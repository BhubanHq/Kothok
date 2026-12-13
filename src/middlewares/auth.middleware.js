import { getCookie } from "hono/cookie";
import { verify } from "hono/jwt";
import prisma from "../db/prisma.js";
import { ApiError } from "../utils/api-error.js";

const authMiddleware = async (c, next) => {
    const token = getCookie(c, "accessToken");

    if (!token) {
        throw new ApiError(401, "Authentication required");
    }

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

    const user = await prisma.user.findUnique({
        where: {
            id: payload.id
        },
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

    c.set("user", {
        id: user.id,
        username: user.username,
        role: user.role
    });

    await next();
};

const optionalAuthMiddleware = async (c, next) => {
    const token = getCookie(c, "accessToken");

    if (!token) {
        await next();
        return;
    }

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

    const user = await prisma.user.findUnique({
        where: {
            id: payload.id
        },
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

    c.set("user", {
        id: user.id,
        username: user.username,
        role: user.role
    });

    await next();
};

export { authMiddleware, optionalAuthMiddleware };