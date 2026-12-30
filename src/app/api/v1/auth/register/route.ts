import { NextResponse } from "next/server";

import { registerSchema } from "@/schemas/auth";
import { setSessionCookie } from "@/server/auth/session";
import { parseJsonBody } from "@/server/http/json-body";
import { assertSameOrigin } from "@/server/http/origin";
import { enforceAuthRateLimit } from "@/server/http/rate-limit";
import { withRoute } from "@/server/http/route";
import { toUserResponse } from "@/server/http/user-dto";
import { registerUser } from "@/server/services/auth.service";

/** `POST /api/v1/auth/register`: creates a customer account and starts its session (201). */
export const POST = withRoute(async ({ request, logger }) => {
    assertSameOrigin(request);
    enforceAuthRateLimit("register", request);
    const input = await parseJsonBody(request, registerSchema);

    const { user, session } = await registerUser(input);
    logger.info("auth.registered", { userId: user.id });

    const response = NextResponse.json(toUserResponse(user), {
        status: 201,
        headers: { "Cache-Control": "no-store" },
    });
    setSessionCookie(response, session);
    return response;
});
