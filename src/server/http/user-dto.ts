import "server-only";

import type { PublicUserDto, UserResponse } from "@/schemas/auth";
import type { PublicUser } from "@/server/repositories/user.repository";

/** A user in the API's wire format (`publicUserSchema`): ISO dates, no password hash. */
export function toPublicUserDto(user: PublicUser): PublicUserDto {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
    };
}

/** Body of `register`, `login` and `me`. */
export function toUserResponse(user: PublicUser): UserResponse {
    return { user: toPublicUserDto(user) };
}
