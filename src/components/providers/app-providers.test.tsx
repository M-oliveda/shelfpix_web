import { useQueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { useCartStore } from "@/stores/cart-store";

import { AppProviders, createQueryClient } from "./app-providers";

function QueryClientProbe(): ReactNode {
    const client = useQueryClient();
    return <p>{client.getDefaultOptions().queries?.staleTime === 30_000 ? "query client" : "?"}</p>;
}

describe("AppProviders", () => {
    it("provides a query client and loads the saved cart", () => {
        const rehydrate = vi.spyOn(useCartStore.persist, "rehydrate");

        render(
            <AppProviders>
                <QueryClientProbe />
            </AppProviders>,
        );

        expect(screen.getByText("query client")).toBeInTheDocument();
        expect(rehydrate).toHaveBeenCalled();
    });
});

describe("createQueryClient", () => {
    it("never retries mutations", () => {
        expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
    });
});
