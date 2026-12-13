import { getAllUsers, getUserById, banUser, unbanUser } from "./admin.service.js";
import { ApiResponse } from "../../utils/api-response.js";

const getUsers = async (c) => {
    // Get validated query parameters
    const { page, limit } = c.req.valid("query");

    // Call service
    const result = await getAllUsers({
        page,
        limit
    });

    return c.json(
        new ApiResponse(
            200,
            result,
            "Users fetched successfully"
        ),
        200
    );
};

const getUser = async (c) => {
    // Get validated user ID
    const { id } = c.req.valid("param");

    // Call service
    const result = await getUserById(id);

    return c.json(
        new ApiResponse(
            200,
            result,
            "User fetched successfully"
        ),
        200
    );
};

const ban = async (c) => {
    const { id } = c.req.valid("param");

    // Get the currently authenticated admin
    const adminId = c.get("user").id;

    const user = await banUser({
        userId: id,
        adminId
    });

    return c.json(
        new ApiResponse(200, user, "User banned successfully"),
        200
    );
};

const unban = async (c) => {
    const { id } = c.req.valid("param");

    const user = await unbanUser(id);

    return c.json(
        new ApiResponse(200, user, "User unbanned successfully"),
        200
    );
};

export {
    getUsers,
    getUser,
    ban,
    unban,
};