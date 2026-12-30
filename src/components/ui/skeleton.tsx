import { cn } from "@/lib/cn";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
    return (
        <div
            data-slot="skeleton"
            className={cn(
                "animate-[shimmer_1.5s_ease-in-out_infinite] rounded-md bg-linear-to-r from-muted via-muted/50 to-muted bg-size-[200%_100%]",
                className,
            )}
            {...props}
        />
    );
}

export { Skeleton };
