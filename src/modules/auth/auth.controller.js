import { registerUser, loginUser, refreshAccessToken, logoutUser, changePassword } from "./auth.service.js";
import { ApiResponse } from "../../utils/api-response.js";
import { setCookie, getCookie, deleteCookie } from "hono/cookie";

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


const login = async (c) => {
    const { username, password } = c.req.valid("json");

    const result = await loginUser({
        username,
        password
    });

    const isProduction = process.env.NODE_ENV === "production";

    // Access token cookie
    setCookie(c, "accessToken", result.accessToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/",
        maxAge: 15 * 60
    });

    // Refresh token cookie
    setCookie(c, "refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60
    });

    const response = new ApiResponse(
        200,
        result.user,
        "User logged in successfully"
    );

    return c.json(response, 200);
};


const refreshToken = async (c) => {
    const token = getCookie(c, "refreshToken");

    const result = await refreshAccessToken(token);

    const isProduction = process.env.NODE_ENV === "production";

    setCookie(c, "accessToken", result.accessToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/",
        maxAge: 15 * 60
    });

    setCookie(c, "refreshToken", result.refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60
    });

    const response = new ApiResponse(
        200,
        result.user,
        "Tokens refreshed successfully"
    );

    return c.json(response, 200);
};

const logout = async (c) => {
    const token = getCookie(c, "refreshToken");

    await logoutUser(token);

    deleteCookie(c, "accessToken", {
        path: "/"
    });

    deleteCookie(c, "refreshToken", {
        path: "/"
    });

    const response = new ApiResponse(
        200,
        null,
        "User logged out successfully"
    );

    return c.json(response, 200);
};

const updatePassword = async (c) => {
    const { currentPassword, newPassword } = c.req.valid("json");

    const user = c.get("user");

    await changePassword({
        userId: user.id,
        currentPassword,
        newPassword
    });

    const response = new ApiResponse(
        200,
        null,
        "Password changed successfully. Please log in again."
    );

    return c.json(response, 200);
};


export {
    register,
    login,
    refreshToken,
    logout,
    updatePassword,
};