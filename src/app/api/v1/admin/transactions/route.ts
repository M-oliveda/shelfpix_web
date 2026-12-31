import { NextResponse } from "next/server";

import { transactionListQuerySchema } from "@/schemas/admin";
import { requireRole, requireUser } from "@/server/auth/guards";
import { parseQuery } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { toTransactionListResponse } from "@/server/http/transaction-dto";
import { listAllTransactions } from "@/server/services/admin.service";

/** `GET /api/v1/admin/transactions`: every payment attempt, filtered and paginated (admins only). */
export const GET = withRoute(async ({ request }) => {
    const user = await requireUser(request);
    requireRole(user, "ADMIN");
    const query = parseQuery(request, transactionListQuerySchema);
    const page = await listAllTransactions(query);
    return NextResponse.json(toTransactionListResponse(page), {
        headers: { "Cache-Control": "no-store" },
    });
});
