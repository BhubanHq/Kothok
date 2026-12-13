import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { registerSchema } from "./auth.validation.js";
import { register } from "./auth.controller.js";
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

export default authRoutes;