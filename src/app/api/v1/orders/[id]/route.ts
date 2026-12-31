import { NextResponse } from "next/server";

import { orderIdSchema } from "@/schemas/order";
import { requireUser } from "@/server/auth/guards";
import { toOrderDto } from "@/server/http/order-dto";
import { parsePathParam } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { getOrderForUser, orderNotFound } from "@/server/services/order.service";

/** `GET /api/v1/orders/{id}`: an order with items and payments, for its owner or an admin. */
export const GET = withRoute<RouteContext<"/api/v1/orders/[id]">>(
    async ({ request }, { params }) => {
        const user = await requireUser(request);
        const id = parsePathParam((await params).id, orderIdSchema, orderNotFound);
        const order = await getOrderForUser(id, user);
        return NextResponse.json(
            { order: toOrderDto(order) },
            { headers: { "Cache-Control": "no-store" } },
        );
    },
);
