import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";

import { authMiddleware } from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/role.middleware.js";

import { getUsers, getUser, ban, unban } from "./admin.controller.js";
import { getUsersSchema, userIdSchema } from "./admin.validation.js";

const adminRoutes = new Hono();

// Get all users
adminRoutes.get(
    "/admin/users",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("query", getUsersSchema),
    getUsers
);

// Get user by ID
adminRoutes.get(
    "/admin/users/:id",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("param", userIdSchema),
    getUser
);

adminRoutes.patch(
    "/admin/users/:id/ban",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("param", userIdSchema),
    ban
);

adminRoutes.patch(
    "/admin/users/:id/unban",
    authMiddleware,
    authorizeRoles("ADMIN"),
    zValidator("param", userIdSchema),
    unban
);

export default adminRoutes;