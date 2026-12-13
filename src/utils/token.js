import { sign } from "hono/jwt";
import { createHash } from "node:crypto";

const getExpiryTimestamp = (expiry) => {
    const value = parseInt(expiry);
    const unit = expiry.slice(-1);

    const multipliers = {
        s: 1,
        m: 60,
        h: 60 * 60,
        d: 24 * 60 * 60
    };

    return Math.floor(Date.now() / 1000) + value * multipliers[unit];
};

const generateAccessToken = async (userId) => {
    return await sign(
        {
            id: userId,
            exp: getExpiryTimestamp(process.env.ACCESS_TOKEN_EXPIRY)
        },
        process.env.ACCESS_TOKEN_SECRET
    );
};

const generateRefreshToken = async (userId) => {
    return await sign(
        {
            id: userId,
            exp: getExpiryTimestamp(process.env.REFRESH_TOKEN_EXPIRY)
        },
        process.env.REFRESH_TOKEN_SECRET
    );
};

const hashToken = (token) => {
    return createHash("sha256")
        .update(token)
        .digest("hex");
};

export {
    generateAccessToken,
    generateRefreshToken,
    hashToken,
    getExpiryTimestamp
};