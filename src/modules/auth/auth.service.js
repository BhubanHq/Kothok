import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import bcrypt from "bcrypt";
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

export {
    isUsernameTaken,
    hashPassword,
    createUser,
    registerUser,
    verifyPassword,
    loginUser
};