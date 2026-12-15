
import "dotenv/config";
import { randomUUID } from "node:crypto";

import { redisClient, connectRedis } from "./src/db/redis.js";

import {
    storeRefreshToken,
    isRefreshTokenActive,
    rotateRefreshToken,
    revokeTokenFamily,
    revokeUserSessions
} from "./src/modules/auth/auth.redis.js";

const assert = (condition, message) => {
    if (!condition) {
        throw new Error(`FAILED: ${message}`);
    }

    console.log(`PASSED: ${message}`);
};

const test = async () => {
    const userId = 999999;

    try {
        await connectRedis();

        // ========================================
        // TEST 1: Registration and revocation
        // ========================================

        console.log("\nTEST 1: Registration and revocation");

        const family1 = randomUUID();
        const token1 = randomUUID();

        const expiresAt1 = Math.floor(Date.now() / 1000) + 300;

        await storeRefreshToken({
            jti: token1,
            family: family1,
            userId,
            expiresAt: expiresAt1
        });

        assert(
            await isRefreshTokenActive(token1),
            "New refresh token is active"
        );

        await revokeTokenFamily(family1);

        assert(
            !(await isRefreshTokenActive(token1)),
            "Revoked refresh token is inactive"
        );

        // ========================================
        // TEST 2: Token rotation
        // ========================================

        console.log("\nTEST 2: Token rotation");

        const family2 = randomUUID();
        const oldJti = randomUUID();
        const newJti = randomUUID();

        const expiresAt2 = Math.floor(Date.now() / 1000) + 300;

        await storeRefreshToken({
            jti: oldJti,
            family: family2,
            userId,
            expiresAt: expiresAt2
        });

        const rotation = await rotateRefreshToken({
            oldJti,
            newJti,
            family: family2,
            userId,
            newExpiresAt: expiresAt2
        });

        assert(
            rotation.success,
            "Refresh token rotation succeeds"
        );

        assert(
            !(await isRefreshTokenActive(oldJti)),
            "Old refresh token becomes inactive"
        );

        assert(
            await isRefreshTokenActive(newJti),
            "New refresh token becomes active"
        );

        await revokeTokenFamily(family2);

        // ========================================
        // TEST 3: Refresh token reuse detection
        // ========================================

        console.log("\nTEST 3: Refresh token reuse detection");

        const family3 = randomUUID();
        const originalJti = randomUUID();
        const replacementJti = randomUUID();

        const expiresAt3 = Math.floor(Date.now() / 1000) + 300;

        await storeRefreshToken({
            jti: originalJti,
            family: family3,
            userId,
            expiresAt: expiresAt3
        });

        const firstRotation = await rotateRefreshToken({
            oldJti: originalJti,
            newJti: replacementJti,
            family: family3,
            userId,
            newExpiresAt: expiresAt3
        });

        assert(
            firstRotation.success,
            "First rotation succeeds"
        );

        const reuseAttempt = await rotateRefreshToken({
            oldJti: originalJti,
            newJti: randomUUID(),
            family: family3,
            userId,
            newExpiresAt: expiresAt3
        });

        assert(
            !reuseAttempt.success &&
            reuseAttempt.reason === "REUSE",
            "Reusing an old token is detected"
        );

        assert(
            !(await isRefreshTokenActive(replacementJti)),
            "Reuse detection revokes the replacement token"
        );

        // ========================================
        // TEST 4: Device session isolation
        // ========================================

        console.log("\nTEST 4: Device session isolation");

        const familyA = randomUUID();
        const familyB = randomUUID();

        const tokenA = randomUUID();
        const tokenB = randomUUID();

        const expiresAt4 = Math.floor(Date.now() / 1000) + 300;

        await storeRefreshToken({
            jti: tokenA,
            family: familyA,
            userId,
            expiresAt: expiresAt4
        });

        await storeRefreshToken({
            jti: tokenB,
            family: familyB,
            userId,
            expiresAt: expiresAt4
        });

        assert(
            await isRefreshTokenActive(tokenA) &&
            await isRefreshTokenActive(tokenB),
            "Both device sessions are active"
        );

        await revokeTokenFamily(familyA);

        assert(
            !(await isRefreshTokenActive(tokenA)),
            "Logging out Device A revokes its token"
        );

        assert(
            await isRefreshTokenActive(tokenB),
            "Device B remains active"
        );

        await revokeUserSessions(userId);

        assert(
            !(await isRefreshTokenActive(tokenB)),
            "User-wide cleanup revokes remaining sessions"
        );

        // ========================================
        // TEST 5: Concurrent refresh requests
        // ========================================

        console.log("\nTEST 5: Concurrent refresh requests");

        const family5 = randomUUID();
        const originalJti5 = randomUUID();
        const replacementA = randomUUID();
        const replacementB = randomUUID();

        const expiresAt5 = Math.floor(Date.now() / 1000) + 300;

        await storeRefreshToken({
            jti: originalJti5,
            family: family5,
            userId,
            expiresAt: expiresAt5
        });

        // Both requests attempt to rotate the same original token.
        const concurrentResults = await Promise.all([
            rotateRefreshToken({
                oldJti: originalJti5,
                newJti: replacementA,
                family: family5,
                userId,
                newExpiresAt: expiresAt5
            }),

            rotateRefreshToken({
                oldJti: originalJti5,
                newJti: replacementB,
                family: family5,
                userId,
                newExpiresAt: expiresAt5
            })
        ]);

        const successCount = concurrentResults.filter(
            result => result.success
        ).length;

        const reuseCount = concurrentResults.filter(
            result => result.reason === "REUSE"
        ).length;

        assert(
            successCount === 1,
            "Exactly one concurrent rotation initially succeeds"
        );

        assert(
            reuseCount === 1,
            "The competing request detects refresh-token reuse"
        );

        assert(
            !(await isRefreshTokenActive(replacementA)) &&
            !(await isRefreshTokenActive(replacementB)),
            "Reuse detection revokes both competing replacement tokens"
        );

        await revokeUserSessions(userId);

        console.log("\nAll Redis authentication tests passed.");

    } catch (error) {
        console.error("\nTest failed:", error);
        process.exitCode = 1;
    } finally {
        if (redisClient.isOpen) {
            await redisClient.quit();
        }
    }
};

test();
