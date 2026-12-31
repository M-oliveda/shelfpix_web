import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/cn";

/** Centred, padded page column shared by every screen (mobile-first, 320 px to 1920 px). */
export function Container({ className, ...props }: ComponentProps<"div">): ReactNode {
    return (
        <div
            data-slot="container"
            className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8", className)}
            {...props}
        />
    );
}
