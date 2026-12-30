// @vitest-environment node
import { MAX_PAGE, pageQuerySchema, toPageInfo } from "./pagination";

const schema = pageQuerySchema(12, 48);

describe("pageQuerySchema", () => {
    it("defaults and coerces URL strings", () => {
        expect(schema.parse({})).toEqual({ page: 1, pageSize: 12 });
        expect(schema.parse({ page: "3", pageSize: "24" })).toEqual({ page: 3, pageSize: 24 });
    });

    it.each([{ page: "0" }, { page: "1.5" }, { page: String(MAX_PAGE + 1) }, { pageSize: "49" }])(
        "rejects %o",
        (input) => {
            expect(schema.safeParse(input).success).toBe(false);
        },
    );
});

describe("toPageInfo", () => {
    it("counts pages, with at least one", () => {
        expect(toPageInfo(2, 12, 25)).toEqual({ page: 2, pageSize: 12, total: 25, totalPages: 3 });
        expect(toPageInfo(1, 12, 0).totalPages).toBe(1);
    });
});
