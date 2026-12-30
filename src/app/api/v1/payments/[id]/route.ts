import { NextResponse } from "next/server";

import { paymentIdSchema } from "@/schemas/payment";
import { requireUser } from "@/server/auth/guards";
import { toPaymentDto } from "@/server/http/payment-dto";
import { parsePathParam } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { getPaymentForUser, paymentNotFound } from "@/server/services/payment.service";

/**
 * `GET /api/v1/payments/{id}`: current status from our database (never the gateway, D10), for
 * the owner or an admin. The order page polls it.
 */
export const GET = withRoute<RouteContext<"/api/v1/payments/[id]">>(
    async ({ request }, { params }) => {
        const user = await requireUser(request);
        const id = parsePathParam((await params).id, paymentIdSchema, paymentNotFound);
        const payment = await getPaymentForUser(id, user);
        return NextResponse.json(
            { payment: toPaymentDto(payment) },
            { headers: { "Cache-Control": "no-store" } },
        );
    },
);
