import "dotenv/config";

import { Hono } from "hono";
import { cors } from "hono/cors";

import authRoutes from "./modules/auth/auth.routes.js";
import postRoutes from "./modules/posts/post.routes.js";
import categoryRoutes from "./modules/categories/category.routes.js";
import commentRoutes from "./modules/comments/comment.routes.js";
import likeRoutes from "./modules/likes/like.routes.js";
import userRoutes from "./modules/users/user.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

import { ApiError } from "./utils/api-error.js";
import { ApiResponse } from "./utils/api-response.js";

const app = new Hono();

// ============================================
// CORS configuration
// ============================================

app.use(
    "/api/*",
    cors({
        origin: process.env.FRONTEND_URL || "http://localhost:5173",

        allowMethods: [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ],

        allowHeaders: [
            "Content-Type",
            "Authorization"
        ],

        credentials: true
    })
);

// ============================================
// Routes
// ============================================

app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/posts", postRoutes);
app.route("/api/v1/categories", categoryRoutes);
app.route("/api/v1", commentRoutes);
app.route("/api/v1", likeRoutes);
app.route("/api/v1", userRoutes);
app.route("/api/v1", adminRoutes);

// ============================================
// Global error handler
// ============================================

app.onError((err, c) => {
    if (err instanceof ApiError) {
        return c.json(
            new ApiResponse(
                err.statusCode,
                err.data,
                err.message
            ),
            err.statusCode
        );
    }

    console.error(err);

    return c.json(
        new ApiResponse(
            500,
            null,
            "Internal Server Error"
        ),
        500
    );
});

export default app;
