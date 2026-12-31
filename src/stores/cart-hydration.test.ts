import { renderHook } from "@testing-library/react";

// A fresh module: the cart has not been read from storage yet.
describe("useCartHydrated before hydration", () => {
    it("is false until the saved cart loads", async () => {
        vi.resetModules();
        const { useCartHydrated } = await import("./cart-store");

        const { result } = renderHook(() => useCartHydrated());

        expect(result.current).toBe(false);
    });
});
