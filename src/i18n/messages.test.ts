// @vitest-environment node
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";

type Messages = { [key: string]: string | Messages };

/** Every leaf key as a dotted path, e.g. `auth.signIn.title`. */
function leafKeys(messages: Messages, prefix = ""): string[] {
    return Object.entries(messages).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return typeof value === "string" ? [path] : leafKeys(value, path);
    });
}

function leafValues(messages: Messages): [string, string][] {
    const values: [string, string][] = [];
    const walk = (node: Messages, prefix: string): void => {
        for (const [key, value] of Object.entries(node)) {
            const path = prefix ? `${prefix}.${key}` : key;
            if (typeof value === "string") values.push([path, value]);
            else walk(value, path);
        }
    };
    walk(messages, "");
    return values;
}

describe("message catalogs", () => {
    it("pt-BR has exactly the same keys as en, the reference locale", () => {
        expect(leafKeys(ptBR).sort()).toEqual(leafKeys(en).sort());
    });

    it.each([
        ["en", en],
        ["pt-BR", ptBR],
    ] as const)("%s has no empty messages", (_locale, messages) => {
        for (const [path, value] of leafValues(messages)) {
            expect(value.trim(), path).not.toBe("");
        }
    });
});
