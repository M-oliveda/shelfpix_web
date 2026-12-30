// @vitest-environment node
import { z } from "zod";

import { NotFoundError, ValidationError } from "@/lib/errors";

import { parsePathParam, parseQuery } from "./query";

const schema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    q: z.string().optional(),
});

const request = (search: string): Request => new Request(`http://localhost/api/v1/x${search}`);

describe("parseQuery", () => {
    it("returns the parsed query, using the first value of repeated keys", () => {
        expect(parseQuery(request("?page=2&q=a&q=b"), schema)).toEqual({ page: 2, q: "a" });
    });

    it("applies defaults for missing parameters", () => {
        expect(parseQuery(request(""), schema)).toEqual({ page: 1 });
    });

    it("throws a validation error naming the field", () => {
        expect(() => parseQuery(request("?page=0"), schema)).toThrow(ValidationError);
        try {
            parseQuery(request("?page=abc"), schema);
        } catch (error) {
            expect((error as ValidationError).fieldErrors).toHaveProperty("page");
        }
    });
});

describe("parsePathParam", () => {
    const notFound = (): NotFoundError => new NotFoundError("ORDER_NOT_FOUND", "Order not found.");

    it("returns a valid value", () => {
        const id = "6f1c2b8e-1d2c-4a8b-9c3d-2e4f5a6b7c8d";
        expect(parsePathParam(id, z.uuid(), notFound)).toBe(id);
    });

    it("reports a malformed value as not found", () => {
        expect(() => parsePathParam("nope", z.uuid(), notFound)).toThrow(
            expect.objectContaining({ code: "ORDER_NOT_FOUND" }),
        );
    });
});
