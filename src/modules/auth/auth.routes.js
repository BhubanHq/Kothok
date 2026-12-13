import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { register, login } from "./auth.controller.js";
import { registerSchema, loginSchema } from "./auth.validation.js";
import { ApiResponse } from "../../utils/api-response.js";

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

export default authRoutes;