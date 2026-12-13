import { ApiError } from "../utils/api-error.js";

const authorizeRoles = (...roles) => {
    return async (c, next) => {
        const user = c.get("user");

        if (!user || !roles.includes(user.role)) {
            throw new ApiError(403, "You are not authorized to perform this action");
        }

        await next();
    };
};

export { authorizeRoles };
