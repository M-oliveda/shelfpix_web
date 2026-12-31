import { pickSearchParams, type RawSearchParams } from "@/lib/search-params";
import { DATE_RANGE_INVALID } from "@/schemas/date-range";
import { ORDERS_PAGE_SIZE, type OrderListQuery, orderListQuerySchema } from "@/schemas/order";

/** The filter fields as typed in the form: empty strings when unset. */
export type OrderFilterValues = { status: string; from: string; to: string };

/** Why the URL filters were not applied, as an `orderHistory` message key. */
export type OrderFilterError = typeof DATE_RANGE_INVALID | "filtersInvalid";

export type OrderHistoryQuery = {
    query: OrderListQuery;
    values: OrderFilterValues;
    error: OrderFilterError | null;
};

const KEYS = ["status", "from", "to", "page"] as const;

/**
 * "My orders" filters from the URL. A hand-edited or reversed range is not an error page: the
 * filters are dropped, every order is listed and `error` says why. The page size is fixed.
 */
export function readOrderHistoryQuery(params: RawSearchParams): OrderHistoryQuery {
    const raw = pickSearchParams(params, KEYS);
    const values = { status: raw.status ?? "", from: raw.from ?? "", to: raw.to ?? "" };
    const parsed = orderListQuerySchema.safeParse(raw);
    if (parsed.success) {
        return { query: { ...parsed.data, pageSize: ORDERS_PAGE_SIZE }, values, error: null };
    }
    const isRangeError = parsed.error.issues.some((issue) => issue.message === DATE_RANGE_INVALID);
    return {
        query: { page: 1, pageSize: ORDERS_PAGE_SIZE },
        values,
        error: isRangeError ? DATE_RANGE_INVALID : "filtersInvalid",
    };
}

/** True when any filter field is set. */
export function hasOrderFilters({ status, from, to }: OrderFilterValues): boolean {
    return status !== "" || from !== "" || to !== "";
}

/** "My orders" href for `page`, keeping the filters. Empty fields and page 1 are left out. */
export function orderHistoryHref(
    page: number,
    values: OrderFilterValues,
): { pathname: "/orders"; query: Record<string, string> } {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(values)) {
        if (value !== "") query[key] = value;
    }
    if (page > 1) query.page = String(page);
    return { pathname: "/orders", query };
}
