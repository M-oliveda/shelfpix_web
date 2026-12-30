import { NextResponse } from "next/server";

import { productListQuerySchema } from "@/schemas/catalog";
import { toProductListResponse } from "@/server/http/catalog-dto";
import { parseQuery } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { listProducts } from "@/server/services/catalog.service";

/** `GET /api/v1/products`: active products, searchable by title or author, paginated. */
export const GET = withRoute(async ({ request }) => {
    const query = parseQuery(request, productListQuerySchema);
    const page = await listProducts(query);
    return NextResponse.json(toProductListResponse(page));
});
