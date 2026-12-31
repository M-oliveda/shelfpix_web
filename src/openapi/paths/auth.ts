import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";

import { loginSchema, registerSchema } from "@/schemas/auth";

import { SCHEMAS, SESSION_SECURITY } from "../components";
import { USER_RESPONSE_EXAMPLE } from "../examples";
import { emptyResponse, errorResponses, jsonBody, jsonResponse } from "../responses";

const TAG = "Auth";

const SET_COOKIE_NOTE =
    "Sets the `session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` outside local). Browsers, including Swagger UI, send it on later requests automatically.";

/** `/api/v1/auth/*`: sign-up, sign-in, sign-out and the current user. */
export function registerAuthPaths(registry: OpenAPIRegistry): void {
    registry.registerPath({
        method: "post",
        path: "/api/v1/auth/register",
        operationId: "registerUser",
        tags: [TAG],
        summary: "Create an account",
        description: `Creates a customer account and starts its session. ${SET_COOKIE_NOTE} Rate-limited per client IP.`,
        request: {
            body: jsonBody(registerSchema, {
                name: "Ada Lovelace",
                email: "ada@example.com",
                password: "correct-horse-battery",
            }),
        },
        responses: {
            201: jsonResponse(
                "Account created and signed in.",
                SCHEMAS.UserResponse,
                USER_RESPONSE_EXAMPLE,
            ),
            ...errorResponses({
                400: ["VALIDATION_FAILED", "INVALID_JSON"],
                403: ["ORIGIN_NOT_ALLOWED"],
                409: ["EMAIL_TAKEN"],
                413: ["PAYLOAD_TOO_LARGE"],
                415: ["UNSUPPORTED_MEDIA_TYPE"],
                429: ["RATE_LIMITED"],
            }),
        },
    });

    registry.registerPath({
        method: "post",
        path: "/api/v1/auth/login",
        operationId: "loginUser",
        tags: [TAG],
        summary: "Sign in",
        description: `Verifies the credentials and starts a session. ${SET_COOKIE_NOTE} Rate-limited per client IP.`,
        request: {
            body: jsonBody(loginSchema, {
                email: "ada@example.com",
                password: "correct-horse-battery",
            }),
        },
        responses: {
            200: jsonResponse("Signed in.", SCHEMAS.UserResponse, USER_RESPONSE_EXAMPLE),
            ...errorResponses({
                400: ["VALIDATION_FAILED", "INVALID_JSON"],
                401: ["INVALID_CREDENTIALS"],
                403: ["ORIGIN_NOT_ALLOWED"],
                413: ["PAYLOAD_TOO_LARGE"],
                415: ["UNSUPPORTED_MEDIA_TYPE"],
                429: ["RATE_LIMITED"],
            }),
        },
    });

    registry.registerPath({
        method: "post",
        path: "/api/v1/auth/logout",
        operationId: "logoutUser",
        tags: [TAG],
        summary: "Sign out",
        description: "Deletes the current session and clears the `session` cookie.",
        security: SESSION_SECURITY,
        responses: {
            204: emptyResponse("Signed out."),
            ...errorResponses({
                401: ["UNAUTHENTICATED"],
                403: ["ORIGIN_NOT_ALLOWED"],
            }),
        },
    });

    registry.registerPath({
        method: "get",
        path: "/api/v1/auth/me",
        operationId: "getCurrentUser",
        tags: [TAG],
        summary: "Current user",
        description: "The signed-in user.",
        security: SESSION_SECURITY,
        responses: {
            200: jsonResponse("The signed-in user.", SCHEMAS.UserResponse, USER_RESPONSE_EXAMPLE),
            ...errorResponses({ 401: ["UNAUTHENTICATED"] }),
        },
    });
}
