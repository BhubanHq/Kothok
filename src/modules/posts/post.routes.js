import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { create, getById, getAll, update, remove, publish, unpublish } from "./post.controller.js";
import { createPostSchema, getPostsSchema, updatePostSchema } from "./post.validation.js";
import { ApiResponse } from "../../utils/api-response.js";
import { authMiddleware, optionalAuthMiddleware } from "../../middlewares/auth.middleware.js";

const postRoutes = new Hono();

postRoutes.post(
    "/",
    authMiddleware,
    zValidator("json", createPostSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                new ApiResponse(
                    400,
                    result.error.issues,
                    "Validation failed"
                ),
                400
            );
        }
    }),
    create
);

postRoutes.get("/:id", optionalAuthMiddleware, getById);

postRoutes.get(
    "/",
    zValidator("query", getPostsSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                new ApiResponse(
                    400,
                    result.error.issues,
                    "Validation failed"
                ),
                400
            );
        }
    }),
    getAll
);

postRoutes.patch(
    "/:id",
    authMiddleware,
    zValidator("json", updatePostSchema, (result, c) => {
        if (!result.success) {
            return c.json(
                new ApiResponse(
                    400,
                    result.error.issues,
                    "Validation failed"
                ),
                400
            );
        }
    }),
    update
);

postRoutes.delete("/:id", authMiddleware, remove);
postRoutes.patch("/:id/publish", authMiddleware, publish);
postRoutes.patch("/:id/unpublish", authMiddleware, unpublish);

export default postRoutes;