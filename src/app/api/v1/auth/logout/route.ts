import { NextResponse } from "next/server";

import { UnauthorizedError } from "@/lib/errors";
import { clearSessionCookie, readSessionToken } from "@/server/auth/session";
import { assertSameOrigin } from "@/server/http/origin";
import { withRoute } from "@/server/http/route";
import { logoutUser } from "@/server/services/auth.service";

/** `POST /api/v1/auth/logout`: deletes the current session and clears its cookie (204). */
export const POST = withRoute(async ({ request, logger }) => {
    assertSameOrigin(request);

    const isRevoked = await logoutUser(readSessionToken(request.headers));
    if (!isRevoked) throw new UnauthorizedError();
    logger.info("auth.logged_out");

    const response = new NextResponse(null, { status: 204 });
    clearSessionCookie(response);
    return response;
});
