// @vitest-environment node
import { FakePaymentGateway } from "./fake-gateway";
import { JuntosSeFazClient } from "./juntos-se-faz.client";

const env = vi.hoisted(() => ({
    APP_ENV: "local",
    LOG_LEVEL: "info",
    PAYMENT_GATEWAY: "juntos-se-faz",
    JSF_API_BASE_URL: "https://gateway.test/api/v1",
    JSF_API_TOKEN: null,
    JSF_TIMEOUT_MS: 1000,
}));

vi.mock("@/lib/env", () => ({ getEnv: () => env }));

async function loadFresh() {
    vi.resetModules();
    return import("./index");
}

describe("getPaymentGateway", () => {
    it("builds the Juntos Se Faz client by default and reuses it", async () => {
        env.PAYMENT_GATEWAY = "juntos-se-faz";
        const { getPaymentGateway } = await loadFresh();

        const gateway = getPaymentGateway();

        // resetModules gives each test fresh classes, so compare by name, not identity.
        expect(gateway.constructor.name).toBe(JuntosSeFazClient.name);
        expect(getPaymentGateway()).toBe(gateway);
    });

    it("builds the fake gateway when configured", async () => {
        env.PAYMENT_GATEWAY = "fake";
        const { getPaymentGateway } = await loadFresh();

        expect(getPaymentGateway().constructor.name).toBe(FakePaymentGateway.name);
    });

    it("lets tests swap the gateway and restore the configured one", async () => {
        env.PAYMENT_GATEWAY = "fake";
        const { getPaymentGateway, setPaymentGateway } = await loadFresh();
        const replacement = new FakePaymentGateway();

        setPaymentGateway(replacement);
        expect(getPaymentGateway()).toBe(replacement);

        setPaymentGateway(null);
        expect(getPaymentGateway()).not.toBe(replacement);
    });
});
