import {Hono} from 'hono';
import prisma from "./db/prisma.js";
import authRoutes from "./modules/auth/auth.routes.js";
import { ApiError } from "./utils/api-error.js";
import { ApiResponse } from "./utils/api-response.js";
import { authMiddleware } from "./middlewares/auth.middleware.js";
import postRoutes from "./modules/posts/post.routes.js";
import categoryRoutes from "./modules/categories/category.routes.js";
import commentRoutes from "./modules/comments/comment.routes.js";
import likeRoutes from "./modules/likes/like.routes.js";
import userRoutes from "./modules/users/user.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

const app = new Hono();

app.get('/', (c) => {
    return c.json({
        success : true,
        message : "Blogging Platform is running"
    });
});
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/posts", postRoutes);
app.route("/api/v1/categories", categoryRoutes);
app.route("/api/v1", commentRoutes);
app.route("/api/v1", likeRoutes);
app.route("/api/v1", userRoutes);
app.route("/api/v1", adminRoutes);

app.get("/api/v1/test-auth", authMiddleware, (c) => {
    const user = c.get("user");

    return c.json({
        success: true,
        message: "Authenticated successfully",
        data: user
    });
});

app.get("/health", async (c) => {
    try {
        await prisma.$queryRaw`SELECT 1`;

        return c.json({
            success: true,
            message: "Application and database are healthy"
        });
    } catch (error) {
        return c.json({
            success: false,
            message: "Database connection failed"
        }, 503);
    }
});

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