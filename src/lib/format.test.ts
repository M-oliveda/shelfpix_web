// @vitest-environment node
import { formatDateTime, formatPrice } from "./format";

// Intl separates the currency symbol with a no-break space; normalize it for readable assertions.
const plain = (value: string): string => value.replace(/\s/gu, " ");

describe("formatPrice", () => {
    it("formats cents as BRL for each locale", () => {
        expect(plain(formatPrice(4990, "pt-BR"))).toBe("R$ 49,90");
        expect(plain(formatPrice(4990, "en"))).toBe("R$49.90");
        expect(plain(formatPrice(123456, "pt-BR"))).toBe("R$ 1.234,56");
    });
});

describe("formatDateTime", () => {
    it("formats in São Paulo time for the locale", () => {
        const value = "2026-12-30T15:04:00.000Z";

        expect(plain(formatDateTime(value, "pt-BR"))).toBe("30 de dez. de 2026, 12:04");
        expect(plain(formatDateTime(new Date(value), "en"))).toBe("Dec 30, 2026, 12:04 PM");
    });
});
