// @vitest-environment node
import { createdAtRange, toSkipTake } from "./pagination";

describe("toSkipTake", () => {
    it("maps 1-based pages to skip/take", () => {
        expect(toSkipTake({ page: 1, pageSize: 12 })).toEqual({ skip: 0, take: 12 });
        expect(toSkipTake({ page: 3, pageSize: 10 })).toEqual({ skip: 20, take: 10 });
    });

    it("treats pages below 1 as the first page", () => {
        expect(toSkipTake({ page: 0, pageSize: 5 })).toEqual({ skip: 0, take: 5 });
    });
});

describe("createdAtRange", () => {
    const from = new Date("2026-12-01T00:00:00Z");
    const to = new Date("2026-12-31T23:59:59Z");

    it("is undefined without bounds", () => {
        expect(createdAtRange()).toBeUndefined();
    });

    it("includes only the bounds that are set", () => {
        expect(createdAtRange(from)).toEqual({ gte: from });
        expect(createdAtRange(undefined, to)).toEqual({ lte: to });
        expect(createdAtRange(from, to)).toEqual({ gte: from, lte: to });
    });
});
