import { NextResponse } from "next/server";

import { paymentIdSchema } from "@/schemas/payment";
import { requireRole, requireUser } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/http/origin";
import { toPaymentDto } from "@/server/http/payment-dto";
import { parsePathParam } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { paymentNotFound, refundPayment } from "@/server/services/payment.service";

/** `POST /api/v1/payments/{id}/refund`: admins refund an approved payment. */
export const POST = withRoute<RouteContext<"/api/v1/payments/[id]/refund">>(
    async ({ request, correlationId, logger }, { params }) => {
        assertSameOrigin(request);
        const user = await requireUser(request);
        requireRole(user, "ADMIN");
        const id = parsePathParam((await params).id, paymentIdSchema, paymentNotFound);

        const payment = await refundPayment(id, { correlationId, logger });

        return NextResponse.json(
            { payment: toPaymentDto(payment) },
            { headers: { "Cache-Control": "no-store" } },
        );
    },
);
