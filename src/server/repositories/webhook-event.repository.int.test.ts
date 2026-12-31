import { getDb } from "@/server/db";

import { findWebhookEvent, recordWebhookEvent } from "./webhook-event.repository";

const payload = { type: "payment.status_changed", data: { status: "approved" } };

describe("recordWebhookEvent", () => {
    it("records a new event with its payload", async () => {
        expect(await recordWebhookEvent(getDb(), { eventId: "evt_1", payload })).toBe(true);

        const stored = await findWebhookEvent(getDb(), "evt_1");
        expect(stored).toMatchObject({ eventId: "evt_1", payload });
        expect(stored?.processedAt).toBeInstanceOf(Date);
    });

    it("returns false for a redelivery and keeps the first payload", async () => {
        await recordWebhookEvent(getDb(), { eventId: "evt_1", payload });

        expect(
            await recordWebhookEvent(getDb(), { eventId: "evt_1", payload: { other: true } }),
        ).toBe(false);
        expect((await findWebhookEvent(getDb(), "evt_1"))?.payload).toEqual(payload);
    });

    it("keeps the transaction usable after a duplicate", async () => {
        await recordWebhookEvent(getDb(), { eventId: "evt_1", payload });

        const result = await getDb().$transaction(async (tx) => {
            const isNew = await recordWebhookEvent(tx, { eventId: "evt_1", payload });
            const isOtherNew = await recordWebhookEvent(tx, { eventId: "evt_2", payload });
            return { isNew, isOtherNew };
        });

        expect(result).toEqual({ isNew: false, isOtherNew: true });
        expect(await findWebhookEvent(getDb(), "evt_2")).not.toBeNull();
    });

    it("finds nothing for an unknown id", async () => {
        expect(await findWebhookEvent(getDb(), "evt_missing")).toBeNull();
    });
});
