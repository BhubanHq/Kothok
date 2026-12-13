import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { register, login, refreshToken, logout, updatePassword } from "./auth.controller.js";
import { registerSchema, loginSchema, changePasswordSchema } from "./auth.validation.js";
import { ApiResponse } from "../../utils/api-response.js";
import {authMiddleware} from "../../middlewares/auth.middleware.js";

const authRoutes = new Hono();

authRoutes.post(
    "/register",
    zValidator("json", registerSchema, (result, c) => {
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
    register
);

authRoutes.post(
    "/login",
    zValidator("json", loginSchema, (result, c) => {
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
    login
);

authRoutes.post(
    "/change-password",
    authMiddleware,
    zValidator("json", changePasswordSchema, (result, c) => {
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
    updatePassword
);

authRoutes.post("/refresh-token", refreshToken);
authRoutes.post("/logout", logout);

export default authRoutes;