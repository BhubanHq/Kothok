import { Hono } from "hono";
import { authMiddleware, optionalAuthMiddleware } from "../../middlewares/auth.middleware.js";
import { zValidator } from "@hono/zod-validator";
import { createCommentSchema, getCommentsSchema, commentIdSchema, updateCommentSchema } from "./comment.validation.js";
import { create, getByPostId, getById, update, remove} from "./comment.controller.js";

const commentRoutes = new Hono();

commentRoutes.post(
    "/posts/:id/comments",
    authMiddleware,
    zValidator("json", createCommentSchema),
    create
);

commentRoutes.get(
    "/posts/:id/comments",
    optionalAuthMiddleware,
    zValidator("query", getCommentsSchema),
    getByPostId
);

commentRoutes.get(
    "/comments/:id",
    optionalAuthMiddleware,
    zValidator("param", commentIdSchema),
    getById
);

commentRoutes.patch(
    "/comments/:id",
    authMiddleware,
    zValidator("param", commentIdSchema),
    zValidator("json", updateCommentSchema),
    update
);

commentRoutes.delete(
    "/comments/:id",
    authMiddleware,
    zValidator("param", commentIdSchema),
    remove
);

export default commentRoutes;
