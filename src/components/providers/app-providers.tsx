"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { useCartPersistence } from "@/stores/cart-store";

/** Client-side data defaults: one retry, and data counts as fresh for 30 seconds. */
export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: 1, staleTime: 30_000 },
            mutations: { retry: false },
        },
    });
}

export type AppProvidersProps = { children: ReactNode };

/**
 * Client-wide providers: one TanStack Query client per browser session (MASTERPLAN §6.6) and the
 * cart's localStorage persistence.
 */
export function AppProviders({ children }: AppProvidersProps): ReactNode {
    const [queryClient] = useState(createQueryClient);
    useCartPersistence();
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
