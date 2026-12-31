import "server-only";

import type { TransactionListQuery } from "@/schemas/admin";
import { type PageInfo, toPageInfo } from "@/schemas/pagination";
import { type Db, getDb } from "@/server/db";
import { listTransactions, type TransactionView } from "@/server/repositories/payment.repository";

/** One page of payment attempts across all customers. */
export type TransactionPage = { items: TransactionView[]; pageInfo: PageInfo };

/**
 * Every customer's payment attempts, newest first, filtered by status, creation date and
 * customer email. The caller checks the `ADMIN` role.
 */
export async function listAllTransactions(
    query: TransactionListQuery,
    db: Db = getDb(),
): Promise<TransactionPage> {
    const { items, total } = await listTransactions(db, query);
    return { items, pageInfo: toPageInfo(query.page, query.pageSize, total) };
}
