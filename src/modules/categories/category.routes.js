import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";

import {
    create,
    getAll,
    getById,
    update,
    remove
} from "./category.controller.js";

import {
    createCategorySchema,
    updateCategorySchema
} from "./category.validation.js";

import { ApiResponse } from "../../utils/api-response.js";
import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";

const categoryRoutes = new Hono();

// Public routes
categoryRoutes.get("/", getAll);
categoryRoutes.get("/:id", getById);

// Admin-only routes
categoryRoutes.post(
    "/",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("json", createCategorySchema, (result, c) => {
        if (!result.success) {
            return c.json(
                new ApiResponse(400, result.error.issues, "Validation failed"),
                400
            );
        }
    }),
    create
);

categoryRoutes.patch(
    "/:id",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("json", updateCategorySchema, (result, c) => {
        if (!result.success) {
            return c.json(
                new ApiResponse(400, result.error.issues, "Validation failed"),
                400
            );
        }
    }),
    update
);

categoryRoutes.delete(
    "/:id",
    authMiddleware,
    authorizeRoles("ADMIN"),
    remove
);

export default categoryRoutes;
