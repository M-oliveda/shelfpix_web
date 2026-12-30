import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { ORDER_ITEM_MAX_QUANTITY, ORDER_ITEM_MIN_QUANTITY } from "@/schemas/order";

/** localStorage key of the cart; bump {@link CART_STORAGE_VERSION} when its shape changes. */
export const CART_STORAGE_KEY = "shelfpix-cart";
export const CART_STORAGE_VERSION = 1;

/**
 * A cart line. Title, cover and price are a display snapshot only: the server reprices every
 * line when the order is placed (MASTERPLAN §10), so nothing here is trusted.
 */
const cartItemSchema = z.object({
    productId: z.uuid(),
    slug: z.string(),
    title: z.string(),
    author: z.string(),
    coverUrl: z.string(),
    priceCents: z.number().int().positive(),
    quantity: z.number().int().min(ORDER_ITEM_MIN_QUANTITY).max(ORDER_ITEM_MAX_QUANTITY),
});

export type CartItem = z.infer<typeof cartItemSchema>;
export type CartProduct = Omit<CartItem, "quantity">;

/** Outcome of adding one copy: `limit` when the line already holds the maximum. */
export type AddToCartResult = "added" | "limit";

type CartState = {
    items: CartItem[];
    addItem: (product: CartProduct) => AddToCartResult;
    setQuantity: (productId: string, quantity: number) => void;
    removeItems: (productIds: readonly string[]) => void;
    clear: () => void;
};

const clampQuantity = (quantity: number): number =>
    Math.min(ORDER_ITEM_MAX_QUANTITY, Math.max(ORDER_ITEM_MIN_QUANTITY, Math.trunc(quantity)));

/**
 * Persisted lines from storage, keeping only well-formed, unique ones: localStorage is user
 * controlled, so a corrupted or tampered value degrades to a smaller cart instead of a crash.
 */
export function parsePersistedItems(value: unknown): CartItem[] {
    const raw = (value as { items?: unknown } | null | undefined)?.items;
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const items: CartItem[] = [];
    for (const entry of raw) {
        const parsed = cartItemSchema.safeParse(entry);
        if (parsed.success && !seen.has(parsed.data.productId)) {
            seen.add(parsed.data.productId);
            items.push(parsed.data);
        }
    }
    return items;
}

/**
 * The shopping cart (MASTERPLAN §2.1: persisted in the browser). Hydration from localStorage is
 * deferred to {@link useCartPersistence}, so the first client render matches the server's.
 */
export const useCartStore = create<CartState>()(
    persist(
        (set, get) => ({
            items: [],
            addItem: (product) => {
                const existing = get().items.find((item) => item.productId === product.productId);
                if (existing && existing.quantity >= ORDER_ITEM_MAX_QUANTITY) return "limit";
                set(({ items }) => ({
                    items: existing
                        ? items.map((item) =>
                              item.productId === product.productId
                                  ? { ...item, ...product, quantity: item.quantity + 1 }
                                  : item,
                          )
                        : [...items, { ...product, quantity: ORDER_ITEM_MIN_QUANTITY }],
                }));
                return "added";
            },
            setQuantity: (productId, quantity) =>
                set(({ items }) => ({
                    items: items.map((item) =>
                        item.productId === productId
                            ? { ...item, quantity: clampQuantity(quantity) }
                            : item,
                    ),
                })),
            removeItems: (productIds) =>
                set(({ items }) => ({
                    items: items.filter((item) => !productIds.includes(item.productId)),
                })),
            clear: () => set({ items: [] }),
        }),
        {
            name: CART_STORAGE_KEY,
            version: CART_STORAGE_VERSION,
            skipHydration: true,
            partialize: ({ items }) => ({ items }),
            merge: (persisted, current) => ({ ...current, items: parsePersistedItems(persisted) }),
        },
    ),
);

/** Copies in the cart, across all lines. */
export const selectItemCount = (state: Pick<CartState, "items">): number =>
    state.items.reduce((sum, item) => sum + item.quantity, 0);

/** Display-only subtotal in cents; the order total always comes from the server. */
export const selectSubtotalCents = (state: Pick<CartState, "items">): number =>
    state.items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

function subscribeToHydration(onChange: () => void): () => void {
    return useCartStore.persist.onFinishHydration(onChange);
}

/** True once the cart has been read from localStorage; always false on the server. */
export function useCartHydrated(): boolean {
    return useSyncExternalStore(
        subscribeToHydration,
        () => useCartStore.persist.hasHydrated(),
        () => false,
    );
}

/**
 * Loads the persisted cart after the first render and keeps tabs in sync: a change in another
 * tab fires a `storage` event, which re-reads the cart. Mounted once, in the locale layout.
 */
export function useCartPersistence(): void {
    useEffect(() => {
        void useCartStore.persist.rehydrate();
        const onStorage = (event: StorageEvent): void => {
            if (event.key === CART_STORAGE_KEY) void useCartStore.persist.rehydrate();
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);
}
