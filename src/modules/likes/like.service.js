import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";

// Check whether the post exists and is published
const checkPublishedPost = async (postId) => {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            status: true
        }
    });

    if (!post || post.status !== "PUBLISHED") {
        throw new ApiError(404, "Post not found");
    }

    return post;
};


// API 1: Like a post
const likePost = async ({ postId, userId }) => {
    await checkPublishedPost(postId);

    const existingLike = await prisma.like.findUnique({
        where: {
            userId_postId: {
                userId,
                postId
            }
        }
    });

    if (existingLike) {
        throw new ApiError(409, "You have already liked this post");
    }

    const like = await prisma.like.create({
        data: {
            userId,
            postId
        }
    });

    return like;
};


// API 2: Unlike a post
const unlikePost = async ({ postId, userId }) => {
    await checkPublishedPost(postId);

    const existingLike = await prisma.like.findUnique({
        where: {
            userId_postId: {
                userId,
                postId
            }
        }
    });

    if (!existingLike) {
        throw new ApiError(404, "You have not liked this post");
    }

    await prisma.like.delete({
        where: {
            userId_postId: {
                userId,
                postId
            }
        }
    });

    return true;
};


// API 3: Get likes for a post
const getPostLikes = async (postId) => {
    await checkPublishedPost(postId);

    const [likes, likeCount] = await Promise.all([
        prisma.like.findMany({
            where: { postId },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true
                    }
                }
            }
        }),
        prisma.like.count({
            where: { postId }
        })
    ]);

    return {
        likeCount,
        likes
    };
};


// API 4: Check whether the current users liked a post
const getLikeStatus = async ({ postId, userId }) => {
    await checkPublishedPost(postId);

    const [like, likeCount] = await Promise.all([
        userId
            ? prisma.like.findUnique({
                where: {
                    userId_postId: {
                        userId,
                        postId
                    }
                }
            })
            : null,
        prisma.like.count({
            where: { postId }
        })
    ]);

    return {
        liked: Boolean(like),
        likeCount
    };
};


export {
    likePost,
    unlikePost,
    getPostLikes,
    getLikeStatus
};
