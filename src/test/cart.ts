import { act } from "@testing-library/react";

import {
    CART_STORAGE_KEY,
    CART_STORAGE_VERSION,
    type CartItem,
    type CartProduct,
    useCartStore,
} from "@/stores/cart-store";

export const BOOK: CartProduct = {
    productId: "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d",
    slug: "pix-in-practice",
    title: "Pix in Practice",
    author: "Ana Souza",
    coverUrl: "/covers/pix-in-practice.svg",
    priceCents: 4990,
};

export const OTHER_BOOK: CartProduct = {
    productId: "0b9d5c1a-7e2f-4c3b-8a1d-9f8e7d6c5b4a",
    slug: "typescript-from-zero",
    title: "TypeScript from Zero",
    author: "Leo Lima",
    coverUrl: "/covers/typescript-from-zero.svg",
    priceCents: 2990,
};

/** Writes `items` to localStorage the way the store persists them and loads them. */
export async function seedCart(items: CartItem[]): Promise<void> {
    localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ state: { items }, version: CART_STORAGE_VERSION }),
    );
    await act(() => useCartStore.persist.rehydrate());
}

/** Empties the in-memory cart and its storage between tests. */
export function resetCart(): void {
    localStorage.clear();
    useCartStore.setState({ items: [] });
}
