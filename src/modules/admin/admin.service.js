import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";

const getAllUsers = async ({ page, limit }) => {
    // 1. Calculate pagination
    const skip = (page - 1) * limit;

    // 2. Fetch users and total count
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

    // 3. Return users with pagination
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
        where: {
            id: userId
        },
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
    // 1. Prevent admin from banning themselves
    if (userId === adminId) {
        throw new ApiError(403, "You cannot ban yourself");
    }

    // 2. Find the target user
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        },
        select: {
            id: true,
            role: true,
            isBanned: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    // 3. Prevent banning another admin
    if (user.role === "ADMIN") {
        throw new ApiError(403, "You cannot ban another admin");
    }

    // 4. Check whether the user is already banned
    if (user.isBanned) {
        throw new ApiError(409, "User is already banned");
    }

    // 5. Ban the user
    const updatedUser = await prisma.user.update({
        where: {
            id: userId
        },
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
    // 1. Find the user
    const user = await prisma.user.findUnique({
        where: {
            id: userId
        },
        select: {
            id: true,
            role: true,
            isBanned: true
        }
    });

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    // 2. Only regular users can be unbanned
    if (user.role === "ADMIN") {
        throw new ApiError(403, "You cannot unban an admin");
    }

    // 3. Check whether the user is already unbanned
    if (!user.isBanned) {
        throw new ApiError(409, "User is not banned");
    }

    // 4. Unban the user
    const updatedUser = await prisma.user.update({
        where: {
            id: userId
        },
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
    unbanUser,
};