import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder while the saved cart loads from localStorage. */
export function CartSkeleton({ label }: { label: string }): ReactNode {
    return (
        <div>
            <p role="status" className="sr-only">
                {label}
            </p>
            <div className="flex flex-col gap-4" aria-hidden="true">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
            </div>
        </div>
    );
}
