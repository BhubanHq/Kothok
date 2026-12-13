import { registerUser } from "./auth.service.js";
import { ApiResponse } from "../../utils/api-response.js";

const register = async (c) => {
    const { username, password } = c.req.valid("json");

    const user = await registerUser({
        username,
        password
    });

    const response = new ApiResponse(
        201,
        user,
        "User registered successfully"
    );

    return c.json(response, 201);
};

export {
    register
};