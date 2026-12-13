import { createPost, getPostById, getAllPosts, updatePost, deletePost, publishPost, unpublishPost } from "./post.service.js";
import { ApiResponse } from "../../utils/api-response.js";

const create = async (c) => {
    const {
        title,
        content,
        categoryId,
        coverImage
    } = c.req.valid("json");

    const user = c.get("user");

    const post = await createPost({
        title,
        content,
        categoryId,
        coverImage,
        authorId: user.id
    });

    const response = new ApiResponse(
        201,
        post,
        "Post created successfully"
    );

    return c.json(response, 201);
};

const getById = async (c) => {
    const id = Number(c.req.param("id"));
    const user = c.get("user");

    const post = await getPostById({
        postId: id,
        userId: user?.id
    });

    const response = new ApiResponse(
        200,
        post,
        "Post fetched successfully"
    );

    return c.json(response, 200);
};

const getAll = async (c) => {
    const query = c.req.valid("query");

    const result = await getAllPosts(query);

    const response = new ApiResponse(
        200,
        result,
        "Posts fetched successfully"
    );

    return c.json(response, 200);
};

const update = async (c) => {
    const id = Number(c.req.param("id"));
    const data = c.req.valid("json");
    const user = c.get("user");

    const post = await updatePost({
        postId: id,
        userId: user.id,
        data
    });

    const response = new ApiResponse(
        200,
        post,
        "Post updated successfully"
    );

    return c.json(response, 200);
};

const remove = async (c) => {
    const id = Number(c.req.param("id"));
    const user = c.get("user");

    await deletePost({
        postId: id,
        userId: user.id,
        role: user.role
    });

    const response = new ApiResponse(
        200,
        null,
        "Post deleted successfully"
    );

    return c.json(response, 200);
};

const publish = async (c) => {
    const id = Number(c.req.param("id"));
    const user = c.get("user");

    const post = await publishPost({
        postId: id,
        userId: user.id
    });

    const response = new ApiResponse(
        200,
        post,
        "Post published successfully"
    );

    return c.json(response, 200);
};

const unpublish = async (c) => {
    const id = Number(c.req.param("id"));
    const user = c.get("user");

    const post = await unpublishPost({
        postId: id,
        userId: user.id
    });

    const response = new ApiResponse(
        200,
        post,
        "Post unpublished successfully"
    );

    return c.json(response, 200);
};

export { create, getById, getAll, update, remove, publish, unpublish };