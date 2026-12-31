import { NextResponse } from "next/server";

import { createOrderSchema, orderListQuerySchema } from "@/schemas/order";
import { requireUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/json-body";
import { toOrderDto, toOrderListResponse } from "@/server/http/order-dto";
import { assertSameOrigin } from "@/server/http/origin";
import { parseQuery } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { listMyOrders, placeOrder } from "@/server/services/order.service";

const NO_STORE = { "Cache-Control": "no-store" };

/** `POST /api/v1/orders`: creates a `PENDING_PAYMENT` order from cart lines, priced on the server. */
export const POST = withRoute(async ({ request, logger }) => {
    assertSameOrigin(request);
    const user = await requireUser(request);
    const { items } = await parseJsonBody(request, createOrderSchema);

    const order = await placeOrder(user.id, items);
    logger.info("order.created", {
        orderId: order.id,
        userId: user.id,
        itemCount: order.items.length,
        totalCents: order.totalCents,
    });

    return NextResponse.json({ order: toOrderDto(order) }, { status: 201, headers: NO_STORE });
});

/** `GET /api/v1/orders`: the signed-in customer's orders, filtered and paginated. */
export const GET = withRoute(async ({ request }) => {
    const user = await requireUser(request);
    const query = parseQuery(request, orderListQuerySchema);
    const page = await listMyOrders(user.id, query);
    return NextResponse.json(toOrderListResponse(page), { headers: NO_STORE });
});
