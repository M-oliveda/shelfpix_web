import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { transactionListQuerySchema } from "@/schemas/admin";

import { SCHEMAS, SESSION_SECURITY } from "../components";
import { TRANSACTION_LIST_EXAMPLE } from "../examples";
import { errorResponses, jsonResponse } from "../responses";

/** `/api/v1/admin/*`: back-office views, admins only. */
export function registerAdminPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "get",
        path: "/api/v1/admin/transactions",
        operationId: "listTransactions",
        tags: ["Admin"],
        summary: "All transactions (admin)",
        description:
            "Every payment attempt across all customers, newest first. Filters: `status`, `from`/`to` (ISO date-time or UTC calendar date, both days included) and `email` (case-insensitive substring). Pix codes are never listed.",
        security: SESSION_SECURITY,
        request: { query: transactionListQuerySchema },
        responses: {
            200: jsonResponse(
                "A page of transactions.",
                SCHEMAS.TransactionList,
                TRANSACTION_LIST_EXAMPLE,
            ),
            ...errorResponses({
                400: ["VALIDATION_FAILED"],
                401: ["UNAUTHENTICATED"],
                403: ["FORBIDDEN"],
            }),
        },
    });
}
