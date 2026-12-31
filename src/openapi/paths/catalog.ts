import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { productListQuerySchema, productSlugSchema } from "@/schemas/catalog";

import { SCHEMAS } from "../components";
import { PRODUCT_EXAMPLE, PRODUCT_LIST_EXAMPLE, PRODUCT_RESPONSE_EXAMPLE } from "../examples";
import { errorResponses, jsonResponse } from "../responses";

const TAG = "Catalog";

/** `/api/v1/products`: the public e-book catalog. */
export function registerCatalogPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "get",
        path: "/api/v1/products",
        operationId: "listProducts",
        tags: [TAG],
        summary: "List products",
        description:
            "Active e-books sorted by title. `q` searches title and author (case-insensitive); a blank `q` is the same as none.",
        request: { query: productListQuerySchema },
        responses: {
            200: jsonResponse("A page of products.", SCHEMAS.ProductList, PRODUCT_LIST_EXAMPLE),
            ...errorResponses({ 400: ["VALIDATION_FAILED"] }),
        },
    });

    registry.registerPath({
        method: "get",
        path: "/api/v1/products/{slug}",
        operationId: "getProduct",
        tags: [TAG],
        summary: "Get a product",
        description: "One active e-book by slug. Unknown, malformed and inactive slugs are 404.",
        request: {
            params: z.object({
                slug: productSlugSchema.meta({ example: PRODUCT_EXAMPLE.slug }),
            }),
        },
        responses: {
            200: jsonResponse("The product.", SCHEMAS.ProductResponse, PRODUCT_RESPONSE_EXAMPLE),
            ...errorResponses({ 404: ["PRODUCT_NOT_FOUND"] }),
        },
    });
}
