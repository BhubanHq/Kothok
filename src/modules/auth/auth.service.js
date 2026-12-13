import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import bcrypt from "bcrypt";
import { verify } from "hono/jwt";
import {
    generateAccessToken,
    generateRefreshToken,
    hashToken,
    getExpiryTimestamp
} from "../../utils/token.js";


const isUsernameTaken = async (username) => {
    const existingUser = await prisma.user.findUnique({
        where: {
            username
        }
    });

    return Boolean(existingUser);
};

const hashPassword = async (password) => {
    const saltRounds = 12;

    return await bcrypt.hash(password, saltRounds);
};

const createUser = async ({ username, password }) => {
    return await prisma.user.create({
        data: {
            username,
            password
        },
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

    const user = await createUser({
        username,
        password: hashedPassword
    });

    return user;
};

const verifyPassword = async (plainPassword, hashedPassword) => {
    return await bcrypt.compare(plainPassword, hashedPassword);
};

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

    // Generate access and refresh tokens
    const accessToken = await generateAccessToken(user.id);
    const refreshToken = await generateRefreshToken(user.id);

    // Store only the hashed refresh token
    await prisma.refreshToken.create({
        data: {
            tokenHash: hashToken(refreshToken),
            userId: user.id,
            expiresAt: new Date(
                getExpiryTimestamp(process.env.REFRESH_TOKEN_EXPIRY) * 1000
            )
        }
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

    const tokenHash = hashToken(token);

    const session = await prisma.refreshToken.findUnique({
        where: { tokenHash }
    });

    if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        session.userId !== payload.id
    ) {
        throw new ApiError(401, "Refresh token is no longer valid");
    }

    const user = await prisma.user.findUnique({
        where: { id: session.userId }
    });

    if (!user || user.isBanned) {
        throw new ApiError(401, "Account is unavailable");
    }

    const accessToken = await generateAccessToken(user.id);
    const refreshToken = await generateRefreshToken(user.id);

    await prisma.$transaction(async (tx) => {
        const updated = await tx.refreshToken.updateMany({
            where: {
                id: session.id,
                revokedAt: null,
                expiresAt: { gt: new Date() }
            },
            data: {
                revokedAt: new Date()
            }
        });

        if (updated.count !== 1) {
            throw new ApiError(401, "Refresh token already used");
        }

        await tx.refreshToken.create({
            data: {
                tokenHash: hashToken(refreshToken),
                userId: user.id,
                expiresAt: new Date(
                    getExpiryTimestamp(
                        process.env.REFRESH_TOKEN_EXPIRY
                    ) * 1000
                )
            }
        });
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

const logoutUser = async (token) => {
    if (!token) {
        throw new ApiError(401, "Refresh token required");
    }

    const tokenHash = hashToken(token);

    const session = await prisma.refreshToken.findUnique({
        where: { tokenHash }
    });

    if (!session || session.revokedAt) {
        throw new ApiError(401, "Invalid refresh token");
    }

    await prisma.refreshToken.update({
        where: { tokenHash },
        data: {
            revokedAt: new Date()
        }
    });
};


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

    await prisma.$transaction([
        prisma.user.update({
            where: { id: userId },
            data: { password: hashedPassword }
        }),
        prisma.refreshToken.updateMany({
            where: {
                userId,
                revokedAt: null
            },
            data: {
                revokedAt: new Date()
            }
        })
    ]);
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
    changePassword,
};