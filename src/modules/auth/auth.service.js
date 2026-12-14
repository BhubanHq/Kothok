
import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import bcrypt from "bcrypt";
import { verify } from "hono/jwt";
import { randomUUID } from "node:crypto";

import {
    generateAccessToken,
    generateRefreshToken,
    getExpiryTimestamp
} from "../../utils/token.js";

import {
    storeRefreshToken,
    rotateRefreshToken,
    revokeTokenFamily,
    revokeUserSessions
} from "./auth.redis.js";

const isUsernameTaken = async (username) => {
    const existingUser = await prisma.user.findUnique({
        where: { username }
    });

    return Boolean(existingUser);
};

const hashPassword = async (password) => {
    return await bcrypt.hash(password, 12);
};

const createUser = async ({ username, password }) => {
    return await prisma.user.create({
        data: { username, password },
        select: {
            id: true,
            username: true,
            role: true,
            createdAt: true
        }
    });
};

const registerUser = async ({ username, password }) => {
    const usernameTaken = await isUsernameTaken(username);

    if (usernameTaken) {
        throw new ApiError(409, "Username already taken");
    }

    const hashedPassword = await hashPassword(password);

    return await createUser({
        username,
        password: hashedPassword
    });
};

const verifyPassword = async (plainPassword, hashedPassword) => {
    return await bcrypt.compare(plainPassword, hashedPassword);
};

// Login
const loginUser = async ({ username, password }) => {
    const user = await prisma.user.findUnique({
        where: { username }
    });

    if (!user) {
        throw new ApiError(401, "Invalid username or password");
    }

    const isPasswordValid = await verifyPassword(
        password,
        user.password
    );

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid username or password");
    }

    if (user.isBanned) {
        throw new ApiError(403, "Your account has been banned");
    }

    const family = randomUUID();
    const jti = randomUUID();

    const accessToken = await generateAccessToken(user.id);

    const refreshToken = await generateRefreshToken(
        user.id,
        jti,
        family
    );

    const expiresAt = getExpiryTimestamp(
        process.env.REFRESH_TOKEN_EXPIRY
    );

    await storeRefreshToken({
        jti,
        family,
        userId: user.id,
        expiresAt
    });

    return {
        user: {
            id: user.id,
            username: user.username,
            role: user.role
        },
        accessToken,
        refreshToken
    };
};

// Refresh access and refresh tokens
const refreshAccessToken = async (token) => {
    if (!token) {
        throw new ApiError(401, "Refresh token required");
    }

    let payload;

    try {
        payload = await verify(
            token,
            process.env.REFRESH_TOKEN_SECRET,
            "HS256"
        );
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    if (
        payload.typ !== "refresh" ||
        !payload.sub ||
        !payload.jti ||
        !payload.family
    ) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId }
    });

    if (!user || user.isBanned) {
        throw new ApiError(401, "Account is unavailable");
    }

    const newJti = randomUUID();

    const accessToken = await generateAccessToken(user.id);

    const refreshToken = await generateRefreshToken(
        user.id,
        newJti,
        payload.family
    );

    const newExpiresAt = getExpiryTimestamp(
        process.env.REFRESH_TOKEN_EXPIRY
    );

    const rotation = await rotateRefreshToken({
        oldJti: payload.jti,
        newJti,
        family: payload.family,
        userId: user.id,
        newExpiresAt
    });

    if (!rotation.success) {
        if (rotation.reason === "REUSE") {
            throw new ApiError(
                401,
                "Refresh token reuse detected. Please log in again."
            );
        }

        throw new ApiError(
            401,
            "Refresh token is no longer valid"
        );
    }

    return {
        user: {
            id: user.id,
            username: user.username,
            role: user.role
        },
        accessToken,
        refreshToken
    };
};

// Logout
const logoutUser = async (token) => {
    if (!token) {
        throw new ApiError(401, "Refresh token required");
    }

    let payload;

    try {
        payload = await verify(
            token,
            process.env.REFRESH_TOKEN_SECRET,
            "HS256"
        );
    } catch (error) {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    if (
        payload.typ !== "refresh" ||
        !payload.sub ||
        !payload.family
    ) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const userId = Number(payload.sub);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const familyUserKey = `refresh:family-user:${payload.family}`;
    const { redisClient } = await import("../../db/redis.js");

    const familyOwner = await redisClient.get(familyUserKey);

    if (familyOwner !== String(userId)) {
        throw new ApiError(401, "Invalid refresh token");
    }

    await revokeTokenFamily(payload.family);
};

// Change password
const changePassword = async ({
                                  userId,
                                  currentPassword,
                                  newPassword
                              }) => {
    const user = await prisma.user.findUnique({
        where: { id: userId }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const isPasswordValid = await verifyPassword(
        currentPassword,
        user.password
    );

    if (!isPasswordValid) {
        throw new ApiError(400, "Current password is incorrect");
    }

    const hashedPassword = await hashPassword(newPassword);

    // Revoke all existing login sessions
    await revokeUserSessions(userId);

    await prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword }
    });
};

export {
    isUsernameTaken,
    hashPassword,
    createUser,
    registerUser,
    verifyPassword,
    loginUser,
    refreshAccessToken,
    logoutUser,
    changePassword
};
