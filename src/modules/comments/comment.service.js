import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";

const createComment = async ({ content, postId, userId }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            authorId: true,
            status: true
        }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    // Only the post author can comment on their own draft
    if (post.status !== "PUBLISHED" && post.authorId !== userId) {
        throw new ApiError(404, "Post not found");
    }

    const comment = await prisma.comment.create({
        data: {
            content,
            postId,
            userId
        }
    });

    return comment;
};


const getCommentsByPostId = async ({ postId, page, limit, userId }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId },
        select: {
            id: true,
            authorId: true,
            status: true
        }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    // Only the author can view comments on their own draft
    if (post.status !== "PUBLISHED" && post.authorId !== userId) {
        throw new ApiError(404, "Post not found");
    }

    const skip = (page - 1) * limit;

    const [comments, totalComments] = await Promise.all([
        prisma.comment.findMany({
            where: { postId },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true
                    }
                }
            },
            orderBy: {
                createdAt: "desc"
            },
            skip,
            take: limit
        }),
        prisma.comment.count({
            where: { postId }
        })
    ]);

    return {
        comments,
        pagination: {
            totalComments,
            currentPage: page,
            totalPages: Math.ceil(totalComments / limit),
            limit
        }
    };
};


const getCommentById = async ({ commentId, userId }) => {
    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        include: {
            user: {
                select: {
                    id: true,
                    username: true
                }
            },
            post: {
                select: {
                    id: true,
                    authorId: true,
                    status: true
                }
            }
        }
    });

    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    // Only the post author can view comments on their own draft
    if (
        comment.post.status !== "PUBLISHED" &&
        comment.post.authorId !== userId
    ) {
        throw new ApiError(404, "Comment not found");
    }

    return comment;
};

const updateComment = async ({ commentId, content, userId }) => {
    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        select: {
            id: true,
            userId: true
        }
    });

    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    // Only the comment owner can edit
    if (comment.userId !== userId) {
        throw new ApiError(403, "You cannot edit this comment");
    }

    const updatedComment = await prisma.comment.update({
        where: { id: commentId },
        data: { content }
    });

    return updatedComment;
};

const deleteComment = async ({ commentId, userId, userRole }) => {
    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        select: {
            id: true,
            userId: true
        }
    });

    if (!comment) {
        throw new ApiError(404, "Comment not found");
    }

    // Owner can delete their own comment
    // ADMIN can delete any comment
    if (comment.userId !== userId && userRole !== "ADMIN") {
        throw new ApiError(403, "You cannot delete this comment");
    }

    await prisma.comment.delete({
        where: { id: commentId }
    });

    return true;
};


export { createComment, getCommentsByPostId, getCommentById, updateComment, deleteComment };
