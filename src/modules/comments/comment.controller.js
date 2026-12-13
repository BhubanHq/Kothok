import { createComment, getCommentsByPostId, getCommentById, updateComment, deleteComment } from "./comment.service.js";
import { ApiResponse } from "../../utils/api-response.js";

const create = async (c) => {
    const { content } = c.req.valid("json");

    const postId = Number(c.req.param("id"));
    const user = c.get("user");

    const comment = await createComment({
        content,
        postId,
        userId: user.id
    });

    return c.json(
        new ApiResponse(201, comment, "Comment created successfully"),
        201
    );
};

const getByPostId = async (c) => {
    const postId = Number(c.req.param("id"));

    const { page, limit } = c.req.valid("query");

    // Optional authentication: users is null if not logged in
    const user = c.get("user");

    const result = await getCommentsByPostId({
        postId,
        page,
        limit,
        userId: user?.id
    });

    return c.json(
        new ApiResponse(200, result, "Comments fetched successfully"),
        200
    );
};


const getById = async (c) => {
    const { id } = c.req.valid("param");

    const user = c.get("user");

    const comment = await getCommentById({
        commentId: id,
        userId: user?.id
    });

    return c.json(
        new ApiResponse(200, comment, "Comment fetched successfully"),
        200
    );
};

const update = async (c) => {
    const { id } = c.req.valid("param");
    const { content } = c.req.valid("json");

    const user = c.get("user");

    const comment = await updateComment({
        commentId: id,
        content,
        userId: user.id
    });

    return c.json(
        new ApiResponse(200, comment, "Comment updated successfully"),
        200
    );
};

const remove = async (c) => {
    const { id } = c.req.valid("param");

    const user = c.get("user");

    await deleteComment({
        commentId: id,
        userId: user.id,
        userRole: user.role
    });

    return c.json(
        new ApiResponse(200, null, "Comment deleted successfully"),
        200
    );
};



export { create, getByPostId, getById, update, remove };
