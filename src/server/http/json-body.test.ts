// @vitest-environment node
import { z } from "zod";

import {
    MalformedJsonError,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
    ValidationError,
} from "@/lib/errors";

import { FORM_ERRORS_KEY, isJsonContentType, parseJsonBody, readJsonText } from "./json-body";

const schema = z.object({ name: z.string().trim().min(1, "Enter a name.") });

function post(body: BodyInit | null, headers: Record<string, string> = {}): Request {
    return new Request("http://localhost:3000/api/v1/test", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body,
    });
}

/** A body that arrives as a stream, so no `Content-Length` is known up front. */
function streamedPost(chunks: string[]): Request {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
        start(controller) {
            for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
            controller.close();
        },
    });
    return new Request("http://localhost:3000/api/v1/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: stream,
        duplex: "half",
    } as RequestInit);
}

describe("isJsonContentType", () => {
    it.each([
        ["application/json", true],
        ["application/json; charset=utf-8", true],
        ["Application/JSON", true],
        ["text/plain", false],
        ["application/x-www-form-urlencoded", false],
        [null, false],
    ])("%s → %s", (contentType, expected) => {
        expect(isJsonContentType(contentType)).toBe(expected);
    });
});

describe("parseJsonBody", () => {
    it("returns the parsed, transformed value", async () => {
        await expect(
            parseJsonBody(post(JSON.stringify({ name: "  Ada  " })), schema),
        ).resolves.toEqual({
            name: "Ada",
        });
    });

    it("drops keys the schema does not know", async () => {
        const result = await parseJsonBody(
            post(JSON.stringify({ name: "Ada", role: "ADMIN" })),
            schema,
        );

        expect(result).toEqual({ name: "Ada" });
    });

    it("rejects a non-JSON content type with 415", async () => {
        const request = post("name=Ada", { "Content-Type": "application/x-www-form-urlencoded" });

        await expect(parseJsonBody(request, schema)).rejects.toBeInstanceOf(
            UnsupportedMediaTypeError,
        );
    });

    it("rejects a declared length over the limit before reading", async () => {
        const request = post(JSON.stringify({ name: "x".repeat(64) }), {
            "Content-Length": "999999",
        });

        await expect(parseJsonBody(request, schema, 32)).rejects.toBeInstanceOf(
            PayloadTooLargeError,
        );
    });

    it("rejects a streamed body once it passes the limit", async () => {
        const request = streamedPost(['{"name":"', "x".repeat(40), '"}']);

        await expect(parseJsonBody(request, schema, 32)).rejects.toBeInstanceOf(
            PayloadTooLargeError,
        );
    });

    it("reassembles a streamed body within the limit", async () => {
        await expect(parseJsonBody(streamedPost(['{"na', 'me":"Ada"}']), schema)).resolves.toEqual({
            name: "Ada",
        });
    });

    it("rejects malformed JSON", async () => {
        await expect(parseJsonBody(post("{not json"), schema)).rejects.toBeInstanceOf(
            MalformedJsonError,
        );
    });

    it("treats a missing body as malformed JSON", async () => {
        await expect(parseJsonBody(post(null), schema)).rejects.toBeInstanceOf(MalformedJsonError);
    });

    it("reports field errors from the schema", async () => {
        const error = await parseJsonBody(post(JSON.stringify({ name: " " })), schema).catch(
            (caught: unknown) => caught,
        );

        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).fieldErrors).toEqual({ name: ["Enter a name."] });
    });

    it("reports issues that belong to no field under the form key", async () => {
        const error = await parseJsonBody(post(JSON.stringify([1, 2])), schema).catch(
            (caught: unknown) => caught,
        );

        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).fieldErrors[FORM_ERRORS_KEY]).toHaveLength(1);
    });
});

describe("readJsonText", () => {
    it("returns the body exactly as sent, without parsing it", async () => {
        const raw = '{ "b": 1,  "a": "é" }\n';
        expect(await readJsonText(post(raw))).toBe(raw);
    });

    it("applies the same content type and size checks", async () => {
        await expect(readJsonText(post("{}", { "Content-Type": "text/plain" }))).rejects.toThrow(
            UnsupportedMediaTypeError,
        );
        await expect(readJsonText(streamedPost(["x".repeat(20)]), 10)).rejects.toThrow(
            PayloadTooLargeError,
        );
    });
});
