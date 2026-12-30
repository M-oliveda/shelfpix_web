import { createSessionForUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { FakePaymentGateway } from "@/server/payments/fake-gateway";
import { setPaymentGateway } from "@/server/payments";
import { resetRateLimits } from "@/server/http/rate-limit";
import { createOrder, createProduct, createUser } from "@/test/factories";

/**
 * Swaps the process-wide gateway for a fresh {@link FakePaymentGateway} before each test of the
 * calling file, so route tests never reach the real gateway (AGENTS.md §5). Returns a getter for
 * the current fake.
 */
export function setupFakeGateway(): () => FakePaymentGateway {
    let gateway = new FakePaymentGateway();
    beforeEach(() => {
        gateway = new FakePaymentGateway();
        setPaymentGateway(gateway);
        resetRateLimits();
    });
    afterAll(() => setPaymentGateway(null));
    return () => gateway;
}

/** A signed-in user with a session token for the `session` cookie. */
export async function signedIn(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
    const user = await createUser({ role });
    const { token } = await createSessionForUser(getDb(), user.id);
    return { user, token };
}

/** A signed-in customer with one `PENDING_PAYMENT` order. */
export async function customerWithOrder(priceCents = 3990) {
    const { user, token } = await signedIn();
    const order = await createOrder(user.id, [await createProduct({ priceCents })]);
    return { user, token, order };
}
