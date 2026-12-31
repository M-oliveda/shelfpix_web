import { requireUser } from "@/server/auth/guards";
import { withRoute } from "@/server/http/route";
import { toUserResponse } from "@/server/http/user-dto";

/** `GET /api/v1/auth/me`: the signed-in user (200), never cached. */
export const GET = withRoute(async ({ request }) => {
    const user = await requireUser(request);
    return Response.json(toUserResponse(user), { headers: { "Cache-Control": "no-store" } });
});
