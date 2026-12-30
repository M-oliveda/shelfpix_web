import { NextResponse } from "next/server";

import { productSlugSchema } from "@/schemas/catalog";
import { toProductDto } from "@/server/http/catalog-dto";
import { parsePathParam } from "@/server/http/query";
import { withRoute } from "@/server/http/route";
import { getProductBySlug, productNotFound } from "@/server/services/catalog.service";

/** `GET /api/v1/products/{slug}`: one active product (404 when unknown or inactive). */
export const GET = withRoute<RouteContext<"/api/v1/products/[slug]">>(
    async (_context, { params }) => {
        const slug = parsePathParam((await params).slug, productSlugSchema, productNotFound);
        const product = await getProductBySlug(slug);
        return NextResponse.json({ product: toProductDto(product) });
    },
);
