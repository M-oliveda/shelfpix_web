import { randomUUID } from "node:crypto";

import { captureLogs } from "@/test/capture-logs";
import { createSessionForUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createOrder, createProduct, createUser } from "@/test/factories";
import { apiRequest, type TestRequestOptions } from "@/test/http";

import { GET, POST } from "./route";

const PATH = "/api/v1/orders";

async function signedIn(): Promise<{ userId: string; session: string }> {
    const user = await createUser();
    const { token } = await createSessionForUser(getDb(), user.id);
    return { userId: user.id, session: token };
}

const post = (options: TestRequestOptions): Promise<Response> =>
    POST(apiRequest(PATH, { method: "POST", ...options }), undefined);

const list = (search: string, session?: string): Promise<Response> =>
    GET(apiRequest(`${PATH}${search}`, { session }), undefined);

describe("POST /api/v1/orders", () => {
    it("creates a PENDING_PAYMENT order priced on the server and logs ids only", async () => {
        const output = captureLogs();
        const { session, userId } = await signedIn();
        const book = await createProduct({ priceCents: 4990 });

        const response = await post({
            session,
            body: { items: [{ productId: book.id, quantity: 2, priceCents: 1 }], totalCents: 2 },
        });

        expect(response.status).toBe(201);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const { order } = await response.json();
        expect(order).toEqual({
            id: expect.any(String),
            status: "PENDING_PAYMENT",
            totalCents: 9980,
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            items: [
                {
                    id: expect.any(String),
                    productId: book.id,
                    slug: book.slug,
                    title: book.title,
                    author: book.author,
                    coverUrl: book.coverUrl,
                    unitPriceCents: 4990,
                    quantity: 2,
                    lineTotalCents: 9980,
                },
            ],
            payments: [],
        });
        await expect(getDb().order.findUnique({ where: { id: order.id } })).resolves.toMatchObject({
            userId,
            totalCents: 9980,
        });
        expect(output.lines()).toContainEqual(
            expect.objectContaining({ message: "order.created", orderId: order.id, userId }),
        );
    });

    it("returns 401 without a session", async () => {
        const book = await createProduct();

        const response = await post({ body: { items: [{ productId: book.id, quantity: 1 }] } });

        expect(response.status).toBe(401);
        expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 for a cross-site request", async () => {
        const { session } = await signedIn();

        const response = await post({
            session,
            body: { items: [] },
            headers: { Origin: "https://evil.example" },
        });

        expect(response.status).toBe(403);
        expect((await response.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
    });

    it("returns 400 for a malformed body", async () => {
        const { session } = await signedIn();

        const response = await post({
            session,
            body: { items: [{ productId: "x", quantity: 1 }] },
        });

        expect(response.status).toBe(400);
        expect((await response.json()).error.code).toBe("VALIDATION_FAILED");
    });

    it("returns 415 for a non-JSON body and 413 for an oversized one", async () => {
        const { session } = await signedIn();

        const wrongType = await post({
            session,
            body: { items: [] },
            headers: { "Content-Type": "text/plain" },
        });
        const tooLarge = await post({ session, body: { items: [], pad: "x".repeat(20_000) } });

        expect(wrongType.status).toBe(415);
        expect(tooLarge.status).toBe(413);
    });

    it.each([
        ["an empty cart", () => ({ items: [] }), "ORDER_EMPTY"],
        [
            "a quantity above the limit",
            (id: string) => ({ items: [{ productId: id, quantity: 6 }] }),
            "ORDER_INVALID_QUANTITY",
        ],
        [
            "an unknown product",
            () => ({ items: [{ productId: randomUUID(), quantity: 1 }] }),
            "PRODUCT_UNAVAILABLE",
        ],
    ])("returns 422 for %s", async (_label, body, code) => {
        const { session } = await signedIn();
        const book = await createProduct();

        const response = await post({ session, body: body(book.id) });

        expect(response.status).toBe(422);
        expect((await response.json()).error.code).toBe(code);
        await expect(getDb().order.count()).resolves.toBe(0);
    });
});

describe("GET /api/v1/orders", () => {
    it("lists the customer's orders, newest first", async () => {
        const { session, userId } = await signedIn();
        const book = await createProduct();
        const first = await createOrder(userId, [book]);
        const second = await createOrder(userId, [book], "PAID");
        await createOrder((await createUser()).id, [book]);
        // Rows created within the same millisecond would tie; pin the older one's timestamp.
        await getDb().order.update({
            where: { id: first.id },
            data: { createdAt: new Date("2026-12-01T12:00:00.000Z") },
        });

        const response = await list("", session);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const body = await response.json();
        expect(body.items.map((order: { id: string }) => order.id)).toEqual([second.id, first.id]);
        expect(body.items[0]).toEqual({
            id: second.id,
            status: "PAID",
            totalCents: second.totalCents,
            itemCount: 1,
            createdAt: second.createdAt.toISOString(),
        });
        expect(body.pageInfo).toEqual({ page: 1, pageSize: 10, total: 2, totalPages: 1 });
    });

    it("filters by status", async () => {
        const { session, userId } = await signedIn();
        const book = await createProduct();
        await createOrder(userId, [book]);
        await createOrder(userId, [book], "PAID");

        const body = await (await list("?status=PAID", session)).json();

        expect(body.items).toHaveLength(1);
    });

    it("includes orders placed late on the `to` calendar day", async () => {
        const { session, userId } = await signedIn();
        const book = await createProduct();
        const late = await createOrder(userId, [book]);
        const nextDay = await createOrder(userId, [book]);
        await getDb().order.update({
            where: { id: late.id },
            data: { createdAt: new Date("2026-12-30T23:30:00.000Z") },
        });
        await getDb().order.update({
            where: { id: nextDay.id },
            data: { createdAt: new Date("2026-12-31T00:00:00.000Z") },
        });

        const body = await (await list("?from=2026-12-30&to=2026-12-30", session)).json();

        expect(body.items.map((order: { id: string }) => order.id)).toEqual([late.id]);
    });

    it("returns 400 for an invalid filter", async () => {
        const { session } = await signedIn();

        const response = await list("?from=2026-12-30&to=2026-12-01", session);

        expect(response.status).toBe(400);
        expect((await response.json()).error.details.fieldErrors.to).toEqual(["dateRangeInvalid"]);
    });

    it("returns 401 without a session", async () => {
        expect((await list("")).status).toBe(401);
    });
});
