import { serve } from "@hono/node-server";
import app from "./app.js";
import { connectRedis } from "./db/redis.js";
import "dotenv/config";

const PORT = Number(process.env.PORT) || 3000;

const startServer = async () => {
    try {
        await connectRedis();

        serve({
            fetch: app.fetch,
            port: PORT
        });

        console.log(`Listening on ${PORT}`);
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

startServer();
