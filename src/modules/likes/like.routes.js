import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { authMiddleware, optionalAuthMiddleware } from "../../middlewares/auth.middleware.js";
import { postIdSchema } from "./like.validation.js";
import {
    like,
    unlike,
    getLikes,
    getStatus
} from "./like.controller.js";

const likeRoutes = new Hono();

// Like a post
likeRoutes.post(
    "/posts/:id/like",
    authMiddleware,
    zValidator("param", postIdSchema),
    like
);

// Unlike a post
likeRoutes.delete(
    "/posts/:id/like",
    authMiddleware,
    zValidator("param", postIdSchema),
    unlike
);

// Get likes for a post
likeRoutes.get(
    "/posts/:id/likes",
    zValidator("param", postIdSchema),
    getLikes
);

// Check like status
likeRoutes.get(
    "/posts/:id/like/status",
    optionalAuthMiddleware,
    zValidator("param", postIdSchema),
    getStatus
);

export default likeRoutes;
