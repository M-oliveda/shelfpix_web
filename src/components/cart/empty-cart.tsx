import { ShoppingCartIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@/components/ui/empty";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/lib/button-variants";
import { cn } from "@/lib/cn";
import { TOUCH_TARGET_FOCUS } from "@/lib/focus-target";

export type EmptyCartProps = { title: string; description: string; action: string };

/** Empty state of the cart and checkout, pointing back to the catalog. */
export function EmptyCart({ title, description, action }: EmptyCartProps): ReactNode {
    return (
        <Empty className="border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <ShoppingCartIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle className="text-lg">{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
                <Link href="/" className={cn(buttonVariants(), TOUCH_TARGET_FOCUS)}>
                    {action}
                </Link>
            </EmptyContent>
        </Empty>
    );
}
