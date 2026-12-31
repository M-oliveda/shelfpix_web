import { getDb } from "@/server/db";
import { createOrder, createPayment, createProduct, createUser } from "@/test/factories";
import { apiRequest } from "@/test/http";
import { signedIn } from "@/test/payments";

import { GET } from "./route";

const PATH = "/api/v1/admin/transactions";

const list = (search: string, session?: string): Promise<Response> =>
    GET(apiRequest(`${PATH}${search}`, { session }), undefined);

/** Two customers with one payment each: Ana's approved, Bob's declined a day earlier. */
async function seedTransactions() {
    const book = await createProduct({ priceCents: 4990 });
    const ana = await createUser({ name: "Ana Souza", email: "ana@example.test" });
    const bob = await createUser({ name: "Bob Lima", email: "bob@example.test" });
    const anaOrder = await createOrder(ana.id, [book], "PAID");
    const bobOrder = await createOrder(bob.id, [book], "PAYMENT_FAILED");
    const approved = await createPayment(anaOrder, {
        status: "APPROVED",
        pixCode: "000201secret-pix-code",
    });
    const declined = await createPayment(bobOrder, { status: "DECLINED" });
    await getDb().payment.update({
        where: { id: approved.id },
        data: { createdAt: new Date("2026-12-30T23:30:00.000Z") },
    });
    await getDb().payment.update({
        where: { id: declined.id },
        data: { createdAt: new Date("2026-12-29T10:00:00.000Z") },
    });
    return { ana, anaOrder, approved, declined };
}

const ids = async (response: Response): Promise<string[]> =>
    (await response.json()).items.map((item: { id: string }) => item.id);

describe("GET /api/v1/admin/transactions", () => {
    it("lists every customer's payments, newest first, without Pix codes", async () => {
        const { ana, anaOrder, approved, declined } = await seedTransactions();
        const { token } = await signedIn("ADMIN");

        const response = await list("", token);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        const body = await response.json();
        expect(body.items.map((item: { id: string }) => item.id)).toEqual([
            approved.id,
            declined.id,
        ]);
        expect(body.items[0]).toEqual({
            id: approved.id,
            status: "APPROVED",
            method: "PIX",
            amountCents: 4990,
            failureReason: null,
            createdAt: "2026-12-30T23:30:00.000Z",
            updatedAt: expect.any(String),
            order: { id: anaOrder.id, status: "PAID" },
            customer: { id: ana.id, name: "Ana Souza", email: "ana@example.test" },
        });
        expect(JSON.stringify(body)).not.toContain("secret-pix-code");
        expect(body.pageInfo).toEqual({ page: 1, pageSize: 20, total: 2, totalPages: 1 });
    });

    it("filters by status, by part of the email and by a whole calendar day", async () => {
        const { approved, declined } = await seedTransactions();
        const { token } = await signedIn("ADMIN");

        await expect(ids(await list("?status=DECLINED", token))).resolves.toEqual([declined.id]);
        await expect(ids(await list("?email=ANA%40", token))).resolves.toEqual([approved.id]);
        await expect(ids(await list("?from=2026-12-30&to=2026-12-30", token))).resolves.toEqual([
            approved.id,
        ]);
        await expect(ids(await list("?status=REFUNDED", token))).resolves.toEqual([]);
    });

    it("paginates", async () => {
        const { approved, declined } = await seedTransactions();
        const { token } = await signedIn("ADMIN");

        const body = await (await list("?pageSize=1&page=2", token)).json();

        expect(body.items.map((item: { id: string }) => item.id)).toEqual([declined.id]);
        expect(body.items).not.toContainEqual(expect.objectContaining({ id: approved.id }));
        expect(body.pageInfo).toEqual({ page: 2, pageSize: 1, total: 2, totalPages: 2 });
    });

    it.each([
        ["an unknown status", "?status=PAID"],
        ["a malformed date", "?from=yesterday"],
        ["a reversed range", "?from=2026-12-31&to=2026-12-01"],
        ["an oversized page", "?pageSize=101"],
        ["a blank email", "?email=%20"],
        ["an overlong email", `?email=${"a".repeat(255)}`],
    ])("returns 400 for %s", async (_label, search) => {
        const { token } = await signedIn("ADMIN");

        const response = await list(search, token);

        expect(response.status).toBe(400);
        expect((await response.json()).error.code).toBe("VALIDATION_FAILED");
    });

    it("returns 401 without a session", async () => {
        const response = await list("");

        expect(response.status).toBe(401);
        expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
    });

    it("returns 403 to customers", async () => {
        await seedTransactions();
        const { token } = await signedIn("CUSTOMER");

        const response = await list("", token);

        expect(response.status).toBe(403);
        expect((await response.json()).error.code).toBe("FORBIDDEN");
    });
});
