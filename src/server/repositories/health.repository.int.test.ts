import { getDb } from "@/server/db";

import { pingDatabase } from "./health.repository";

describe("pingDatabase", () => {
    it("resolves against a reachable database", async () => {
        await expect(pingDatabase(getDb())).resolves.toBeUndefined();
    });
});
