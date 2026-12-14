
import {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    changePassword
} from "./auth.service.js";

import { ApiResponse } from "../../utils/api-response.js";
import {
    setCookie,
    getCookie,
    deleteCookie
} from "hono/cookie";

const getCookieOptions = () => {
    const isProduction = process.env.NODE_ENV === "production";

    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/"
    };
};

const setAuthCookies = (c, result) => {
    const options = getCookieOptions();

    setCookie(c, "accessToken", result.accessToken, {
        ...options,
        maxAge: 15 * 60
    });

    setCookie(c, "refreshToken", result.refreshToken, {
        ...options,
        maxAge: 7 * 24 * 60 * 60
    });
};

const clearAuthCookies = (c) => {
    const options = getCookieOptions();

    deleteCookie(c, "accessToken", options);
    deleteCookie(c, "refreshToken", options);
};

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

    setAuthCookies(c, result);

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

    setAuthCookies(c, result);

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

    clearAuthCookies(c);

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

    clearAuthCookies(c);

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
    updatePassword
};
