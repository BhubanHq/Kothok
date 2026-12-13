import {
    likePost,
    unlikePost,
    getPostLikes,
    getLikeStatus
} from "./like.service.js";

import { ApiResponse } from "../../utils/api-response.js";

// API 1: Like a post
const like = async (c) => {
    const { id } = c.req.valid("param");
    const user = c.get("user");

    const result = await likePost({
        postId: id,
        userId: user.id
    });

    return c.json(
        new ApiResponse(201, result, "Post liked successfully"),
        201
    );
};


// API 2: Unlike a post
const unlike = async (c) => {
    const { id } = c.req.valid("param");
    const user = c.get("user");

    await unlikePost({
        postId: id,
        userId: user.id
    });

    return c.json(
        new ApiResponse(200, null, "Post unliked successfully"),
        200
    );
};


// API 3: Get likes for a post
const getLikes = async (c) => {
    const { id } = c.req.valid("param");

    const result = await getPostLikes(id);

    return c.json(
        new ApiResponse(200, result, "Post likes fetched successfully"),
        200
    );
};


// API 4: Get like status
const getStatus = async (c) => {
    const { id } = c.req.valid("param");

    const user = c.get("user");

    const result = await getLikeStatus({
        postId: id,
        userId: user?.id
    });

    return c.json(
        new ApiResponse(200, result, "Like status fetched successfully"),
        200
    );
};


export { like, unlike, getLikes, getStatus };
