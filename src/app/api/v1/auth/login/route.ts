import { NextResponse } from "next/server";

import { InvalidCredentialsError } from "@/lib/errors";
import { loginSchema } from "@/schemas/auth";
import { setSessionCookie } from "@/server/auth/session";
import { parseJsonBody } from "@/server/http/json-body";
import { assertSameOrigin } from "@/server/http/origin";
import { enforceAuthRateLimit } from "@/server/http/rate-limit";
import { withRoute } from "@/server/http/route";
import { toUserResponse } from "@/server/http/user-dto";
import { loginUser } from "@/server/services/auth.service";

/** `POST /api/v1/auth/login`: verifies credentials and starts a session (200). */
export const POST = withRoute(async ({ request, logger }) => {
    assertSameOrigin(request);
    enforceAuthRateLimit("login", request);
    const input = await parseJsonBody(request, loginSchema);

    let result;
    try {
        result = await loginUser(input);
    } catch (error) {
        // Metadata only: never the email that was tried (MASTERPLAN §10).
        if (error instanceof InvalidCredentialsError) logger.info("auth.login_failed");
        throw error;
    }
    logger.info("auth.login_succeeded", { userId: result.user.id });

    const response = NextResponse.json(toUserResponse(result.user), {
        headers: { "Cache-Control": "no-store" },
    });
    setSessionCookie(response, result.session);
    return response;
});
