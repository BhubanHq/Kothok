
import { getCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import prisma from "../db/prisma.js";
import { ApiError } from "../utils/api-error.js";

const getAuthenticatedUser = async (token) => {
    let payload;

    try {
        payload = await verify(
            token,
            process.env.ACCESS_TOKEN_SECRET,
            "HS256"
        );
    } catch (error) {
        throw new ApiError(401, "Invalid or expired access token");
    }

    if (payload.typ !== "access" || !payload.sub) {
        throw new ApiError(401, "Invalid access token");
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new ApiError(401, "Invalid access token");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            username: true,
            role: true,
            isBanned: true
        }
    });

    if (!user) {
        throw new ApiError(401, "User not found");
    }

    if (user.isBanned) {
        throw new ApiError(403, "Your account has been banned");
    }

    return {
        id: user.id,
        username: user.username,
        role: user.role
    };
};

const authMiddleware = async (c, next) => {
    const token = getCookie(c, "accessToken");

    if (!token) {
        throw new ApiError(401, "Authentication required");
    }

    const user = await getAuthenticatedUser(token);

    c.set("user", user);

    await next();
};

const optionalAuthMiddleware = async (c, next) => {
    const token = getCookie(c, "accessToken");

    if (!token) {
        await next();
        return;
    }

    const user = await getAuthenticatedUser(token);

    c.set("user", user);

    await next();
};

export { authMiddleware, optionalAuthMiddleware };
