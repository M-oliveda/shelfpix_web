import { NextResponse } from "next/server";

import { orderIdSchema } from "@/schemas/order";
import { requireUser } from "@/server/auth/guards";
import { requireIdempotencyKey } from "@/server/http/idempotency";
import { assertSameOrigin } from "@/server/http/origin";
import { toPaymentDto } from "@/server/http/payment-dto";
import { parsePathParam } from "@/server/http/query";
import { enforcePaymentRateLimit } from "@/server/http/rate-limit";
import { withRoute } from "@/server/http/route";
import { orderNotFound } from "@/server/services/order.service";
import { startPayment } from "@/server/services/payment.service";

/**
 * `POST /api/v1/orders/{id}/payments`: starts a Pix payment for the customer's own order. 201 for
 * a new payment; 200 with the same payment when the `Idempotency-Key` was already used.
 */
export const POST = withRoute<RouteContext<"/api/v1/orders/[id]/payments">>(
    async ({ request, correlationId, logger }, { params }) => {
        assertSameOrigin(request);
        const user = await requireUser(request);
        const orderId = parsePathParam((await params).id, orderIdSchema, orderNotFound);
        const idempotencyKey = requireIdempotencyKey(request);
        enforcePaymentRateLimit(user.id);

        const { payment, isReplay } = await startPayment(orderId, user, idempotencyKey, {
            correlationId,
            logger,
        });

        return NextResponse.json(
            { payment: toPaymentDto(payment) },
            { status: isReplay ? 200 : 201, headers: { "Cache-Control": "no-store" } },
        );
    },
);
