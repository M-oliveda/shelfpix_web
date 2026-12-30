import { NextResponse } from "next/server";

import { paymentIdSchema, simulatePaymentSchema } from "@/schemas/payment";
import { requireUser } from "@/server/auth/guards";
import { parseJsonBody } from "@/server/http/json-body";
import { assertSameOrigin } from "@/server/http/origin";
import { toPaymentDto } from "@/server/http/payment-dto";
import { parsePathParam } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { paymentNotFound, simulatePayment } from "@/server/services/payment.service";

/**
 * `POST /api/v1/payments/{id}/simulate`: sandbox only. Drives the owner's pending payment to
 * `approve`, `decline`, `expire` or `cancel` through the gateway.
 */
export const POST = withRoute<RouteContext<"/api/v1/payments/[id]/simulate">>(
    async ({ request, correlationId, logger }, { params }) => {
        assertSameOrigin(request);
        const user = await requireUser(request);
        const id = parsePathParam((await params).id, paymentIdSchema, paymentNotFound);
        const { outcome } = await parseJsonBody(request, simulatePaymentSchema);

        const payment = await simulatePayment(id, user, outcome, { correlationId, logger });

        return NextResponse.json(
            { payment: toPaymentDto(payment) },
            { headers: { "Cache-Control": "no-store" } },
        );
    },
);
