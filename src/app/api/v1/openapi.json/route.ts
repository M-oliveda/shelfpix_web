import { NextResponse } from "next/server";

import { getOpenApiDocument } from "@/openapi/document";
import { withRoute } from "@/server/http/route";

/**
 * `GET /api/v1/openapi.json`: the OpenAPI 3.1 document Swagger UI reads, generated from the shared
 * Zod schemas. It only changes with a deploy, so clients may cache it briefly.
 */
export const GET = withRoute(async () =>
    NextResponse.json(getOpenApiDocument(), {
        headers: { "Cache-Control": "public, max-age=300" },
    }),
);
