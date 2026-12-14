
import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import { revokeUserSessions } from "../auth/auth.redis.js";

const getAllUsers = async ({ page, limit }) => {
    const skip = (page - 1) * limit;

    const [users, totalUsers] = await Promise.all([
        prisma.user.findMany({
            select: {
                id: true,
                username: true,
                role: true,
                isBanned: true,
                bio: true,
                profilePicture: true,
                createdAt: true
            },
            orderBy: {
                createdAt: "desc"
            },
            skip,
            take: limit
        }),

        prisma.user.count()
    ]);

    return {
        users,
        pagination: {
            totalUsers,
            currentPage: page,
            totalPages: Math.ceil(totalUsers / limit),
            limit,
            hasNextPage: page < Math.ceil(totalUsers / limit),
            hasPreviousPage: page > 1
        }
    };
};

const getUserById = async (userId) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            username: true,
            role: true,
            isBanned: true,
            bio: true,
            profilePicture: true,
            createdAt: true,
            updatedAt: true,
            _count: {
                select: {
                    posts: true,
                    comments: true,
                    likes: true
                }
            }
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return {
        ...user,
        totalPosts: user._count.posts,
        totalComments: user._count.comments,
        totalLikes: user._count.likes,
        _count: undefined
    };
};

const banUser = async ({ userId, adminId }) => {
    if (userId === adminId) {
        throw new ApiError(403, "You cannot ban yourself");
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            role: true,
            isBanned: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    if (user.role === "ADMIN") {
        throw new ApiError(403, "You cannot ban another admin");
    }

    if (user.isBanned) {
        throw new ApiError(409, "User is already banned");
    }

    // Revoke all refresh-token sessions before banning.
    await revokeUserSessions(userId);

    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
            isBanned: true
        },
        select: {
            id: true,
            username: true,
            role: true,
            isBanned: true
        }
    });

    return updatedUser;
};

const unbanUser = async (userId) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            role: true,
            isBanned: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    if (user.role === "ADMIN") {
        throw new ApiError(403, "You cannot unban an admin");
    }

    if (!user.isBanned) {
        throw new ApiError(409, "User is not banned");
    }

    const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
            isBanned: false
        },
        select: {
            id: true,
            username: true,
            role: true,
            isBanned: true
        }
    });

    return updatedUser;
};

export {
    getAllUsers,
    getUserById,
    banUser,
    unbanUser
};
