import { transactionFilterFormSchema, type TransactionFilterValues } from "@/schemas/admin";
import { MAX_PAGE } from "@/schemas/pagination";

export const TRANSACTIONS_PATH = "/admin/transactions";
const API_PATH = "/api/v1/admin/transactions";

export const EMPTY_TRANSACTION_FILTERS: TransactionFilterValues = {
    status: "",
    from: "",
    to: "",
    email: "",
};

/** Read-only view of URL search params, as `useSearchParams()` returns them. */
export type SearchParamsReader = Pick<URLSearchParams, "get">;

export type TransactionFilterState = { values: TransactionFilterValues; page: number };

/**
 * The admin filters held in the URL. Each field is checked on its own: a hand-edited value is
 * dropped (left unfiltered) instead of failing the whole screen, and a reversed range drops `to`.
 */
export function readTransactionFilters(params: SearchParamsReader): TransactionFilterState {
    const values = { ...EMPTY_TRANSACTION_FILTERS };
    const shape = transactionFilterFormSchema.shape;
    for (const key of ["status", "from", "to", "email"] as const) {
        const parsed = shape[key].safeParse(params.get(key)?.trim() ?? "");
        if (parsed.success) Object.assign(values, { [key]: parsed.data });
    }
    if (values.from !== "" && values.to !== "" && values.from > values.to) values.to = "";

    const page = Number(params.get("page"));
    return {
        values,
        page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
    };
}

/** The non-empty filters plus `page` (left out on page 1), as URL query entries. */
export function transactionSearch(
    values: TransactionFilterValues,
    page: number,
): Record<string, string> {
    const search: Record<string, string> = {};
    for (const [key, value] of Object.entries(values)) {
        const trimmed = value.trim();
        if (trimmed !== "") search[key] = trimmed;
    }
    if (page > 1) search.page = String(page);
    return search;
}

/** The `GET /api/v1/admin/transactions` URL for a search. */
export function transactionsApiPath(search: Record<string, string>): string {
    const query = new URLSearchParams(search).toString();
    return query === "" ? API_PATH : `${API_PATH}?${query}`;
}

/** TanStack Query key of the admin list; the prefix alone invalidates every page. */
export function transactionsQueryKey(search: Record<string, string> | null = null) {
    return search === null ? ["admin-transactions"] : ["admin-transactions", search];
}

/** True when any filter is set. */
export function hasTransactionFilters(values: TransactionFilterValues): boolean {
    return Object.values(values).some((value) => value !== "");
}
