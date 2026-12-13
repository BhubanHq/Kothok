import prisma from "../../db/prisma.js";
import { ApiError } from "../../utils/api-error.js";

// Generate a URL-friendly slug
const generateSlug = (title) => {
    return title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
};

// Ensure the slug is unique
const getUniqueSlug = async (title) => {
    const slug = generateSlug(title) || "post";

    let uniqueSlug = slug;
    let count = 1;

    while (await prisma.post.findUnique({
        where: { slug: uniqueSlug }
    })) {
        uniqueSlug = `${slug}-${count}`;
        count++;
    }

    return uniqueSlug;
};

// Create a new draft post
const createPost = async ({
                              title,
                              content,
                              categoryId,
                              coverImage,
                              authorId
                          }) => {
    const category = await prisma.category.findUnique({
        where: { id: categoryId }
    });

    if (!category) {
        throw new ApiError(404, "Category not found");
    }

    const slug = await getUniqueSlug(title);

    const post = await prisma.post.create({
        data: {
            title,
            slug,
            content,
            categoryId,
            coverImage,
            authorId,
            status: "DRAFT"
        },
        include: {
            category: true
        }
    });

    return post;
};

const getPostById = async ({ postId, userId }) => {
    const post = await prisma.post.findUnique({
        where: {
            id: postId
        },
        include: {
            category: true,
            author: {
                select: {
                    id: true,
                    username: true
                }
            }
        }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    // Drafts are visible only to their authors
    if (post.status === "DRAFT" && post.authorId !== userId) {
        throw new ApiError(404, "Post not found");
    }

    return post;
};

const getAllPosts = async ({
                               page,
                               limit,
                               categoryId,
                               search,
                               sortBy,
                               order
                           }) => {
    const where = {
        status: "PUBLISHED"
    };

    if (categoryId) {
        where.categoryId = categoryId;
    }

    if (search) {
        where.OR = [
            {
                title: {
                    contains: search
                }
            },
            {
                content: {
                    contains: search
                }
            }
        ];
    }

    const skip = (page - 1) * limit;

    const [posts, totalPosts] = await prisma.$transaction([
        prisma.post.findMany({
            where,
            skip,
            take: limit,
            orderBy: {
                [sortBy]: order
            },
            include: {
                category: true,
                author: {
                    select: {
                        id: true,
                        username: true
                    }
                }
            }
        }),
        prisma.post.count({ where })
    ]);

    return {
        posts,
        pagination: {
            totalPosts,
            currentPage: page,
            totalPages: Math.ceil(totalPosts / limit),
            limit
        }
    };
};

const updatePost = async ({ postId, userId, data }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    if (post.authorId !== userId) {
        throw new ApiError(403, "You cannot update this post");
    }

    if (data.categoryId) {
        const category = await prisma.category.findUnique({
            where: { id: data.categoryId }
        });

        if (!category) {
            throw new ApiError(404, "Category not found");
        }
    }

    const updatedPost = await prisma.post.update({
        where: { id: postId },
        data,
        include: {
            category: true,
            author: {
                select: {
                    id: true,
                    username: true
                }
            }
        }
    });

    return updatedPost;
};

const deletePost = async ({ postId, userId, role }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    // Only the author or an admin can delete the post
    if (post.authorId !== userId && role !== "ADMIN") {
        throw new ApiError(403, "You cannot delete this post");
    }

    await prisma.post.delete({
        where: { id: postId }
    });
};

const publishPost = async ({ postId, userId }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    if (post.authorId !== userId) {
        throw new ApiError(403, "You cannot publish this post");
    }

    if (post.status === "PUBLISHED") {
        throw new ApiError(400, "Post is already published");
    }

    const publishedPost = await prisma.post.update({
        where: { id: postId },
        data: {
            status: "PUBLISHED"
        },
        include: {
            category: true,
            author: {
                select: {
                    id: true,
                    username: true
                }
            }
        }
    });

    return publishedPost;
};

const unpublishPost = async ({ postId, userId }) => {
    const post = await prisma.post.findUnique({
        where: { id: postId }
    });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    if (post.authorId !== userId) {
        throw new ApiError(403, "You cannot unpublish this post");
    }

    if (post.status === "DRAFT") {
        throw new ApiError(400, "Post is already a draft");
    }

    const updatedPost = await prisma.post.update({
        where: { id: postId },
        data: { status: "DRAFT" },
        include: {
            category: true,
            author: {
                select: {
                    id: true,
                    username: true
                }
            }
        }
    });

    return updatedPost;
};


export { createPost, getPostById, getAllPosts, updatePost, deletePost, publishPost, unpublishPost };
