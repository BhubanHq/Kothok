import { createClient } from "redis";

const redisClient = createClient({
    username: process.env.REDIS_USERNAME || undefined,
    password: process.env.REDIS_PASSWORD,
    socket: {
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: Number(process.env.REDIS_PORT || 6379)
    }
});

redisClient.on("error", (error) => {
    console.error("Redis Client Error:", error);
});

const connectRedis = async () => {
    if (redisClient.isOpen) {
        return;
    }

    await redisClient.connect();

    console.log("Connected to Valkey");
};

export {
    redisClient,
    connectRedis
};
