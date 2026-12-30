import { act, renderHook } from "@testing-library/react";

import { BOOK, OTHER_BOOK, resetCart, seedCart } from "@/test/cart";

import {
    CART_STORAGE_KEY,
    parsePersistedItems,
    selectItemCount,
    selectSubtotalCents,
    useCartHydrated,
    useCartPersistence,
    useCartStore,
} from "./cart-store";

const state = () => useCartStore.getState();

beforeEach(() => resetCart());

describe("cart actions", () => {
    it("adds a product, then another copy of it", () => {
        expect(state().addItem(BOOK)).toBe("added");
        expect(state().addItem(BOOK)).toBe("added");

        expect(state().items).toEqual([{ ...BOOK, quantity: 2 }]);
    });

    it("refuses copies beyond the limit", () => {
        for (let copy = 0; copy < 5; copy += 1) state().addItem(BOOK);

        expect(state().addItem(BOOK)).toBe("limit");
        expect(state().items[0]?.quantity).toBe(5);
    });

    it("refreshes the display snapshot when adding again", () => {
        state().addItem(BOOK);
        state().addItem({ ...BOOK, priceCents: 5990 });

        expect(state().items[0]).toMatchObject({ priceCents: 5990, quantity: 2 });
    });

    it("sets a quantity within the limits and leaves other lines alone", () => {
        state().addItem(BOOK);
        state().addItem(OTHER_BOOK);

        state().setQuantity(BOOK.productId, 9);
        expect(state().items[0]?.quantity).toBe(5);
        state().setQuantity(BOOK.productId, 0);
        expect(state().items[0]?.quantity).toBe(1);
        state().setQuantity(BOOK.productId, 2.7);
        expect(state().items[0]?.quantity).toBe(2);
        expect(state().items[1]?.quantity).toBe(1);
    });

    it("removes lines and clears the cart", () => {
        state().addItem(BOOK);
        state().addItem(OTHER_BOOK);

        state().removeItems([BOOK.productId]);
        expect(state().items.map((item) => item.productId)).toEqual([OTHER_BOOK.productId]);
        state().clear();
        expect(state().items).toEqual([]);
    });
});

describe("selectors", () => {
    it("count copies and sum the display subtotal", () => {
        const items = [
            { ...BOOK, quantity: 2 },
            { ...OTHER_BOOK, quantity: 1 },
        ];

        expect(selectItemCount({ items })).toBe(3);
        expect(selectSubtotalCents({ items })).toBe(12970);
    });
});

describe("persistence", () => {
    it("saves the lines to localStorage", () => {
        state().addItem(BOOK);

        const saved = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? "{}");
        expect(saved).toEqual({ state: { items: [{ ...BOOK, quantity: 1 }] }, version: 1 });
    });

    it("loads saved lines and reports hydration", async () => {
        const { result } = renderHook(() => useCartHydrated());

        await seedCart([{ ...BOOK, quantity: 3 }]);

        expect(state().items).toEqual([{ ...BOOK, quantity: 3 }]);
        expect(result.current).toBe(true);
    });

    it("rehydrates on mount and when another tab changes the cart", async () => {
        const rehydrate = vi.spyOn(useCartStore.persist, "rehydrate");
        const { unmount } = renderHook(() => useCartPersistence());
        expect(rehydrate).toHaveBeenCalledTimes(1);

        act(() => {
            window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
            window.dispatchEvent(new StorageEvent("storage", { key: CART_STORAGE_KEY }));
        });
        expect(rehydrate).toHaveBeenCalledTimes(2);

        unmount();
        window.dispatchEvent(new StorageEvent("storage", { key: CART_STORAGE_KEY }));
        expect(rehydrate).toHaveBeenCalledTimes(2);
    });
});

describe("parsePersistedItems", () => {
    it("keeps only well-formed, unique lines", () => {
        expect(
            parsePersistedItems({
                items: [
                    { ...BOOK, quantity: 1 },
                    { ...BOOK, quantity: 2 },
                    { ...OTHER_BOOK, quantity: 99 },
                    { productId: "nope" },
                    "junk",
                ],
            }),
        ).toEqual([{ ...BOOK, quantity: 1 }]);
    });

    it.each([undefined, null, {}, { items: "x" }])("returns nothing for %o", (value) => {
        expect(parsePersistedItems(value)).toEqual([]);
    });
});
