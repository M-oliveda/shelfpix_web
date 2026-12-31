import { formDataToParams, pickSearchParams } from "./search-params";

describe("pickSearchParams", () => {
    it("keeps the first non-empty, trimmed value of the listed keys only", () => {
        expect(
            pickSearchParams(
                { status: ["PAID", "CANCELLED"], from: " 2026-12-01 ", to: "", other: "x" },
                ["status", "from", "to", "page"],
            ),
        ).toEqual({ status: "PAID", from: "2026-12-01" });
    });

    it("drops blank values and empty arrays", () => {
        expect(pickSearchParams({ status: "   ", page: [] }, ["status", "page"])).toEqual({});
    });
});

describe("formDataToParams", () => {
    it("returns the non-empty string fields of a form, trimmed", () => {
        const form = document.createElement("form");
        form.innerHTML = `
            <input name="email" value=" ana@example.com " />
            <input name="from" value="" />
            <select name="status"><option value="PAID" selected>Paid</option></select>
        `;

        expect(formDataToParams(form)).toEqual({ email: "ana@example.com", status: "PAID" });
    });
});
