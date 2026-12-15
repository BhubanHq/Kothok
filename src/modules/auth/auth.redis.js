
import { redisClient } from "../../db/redis.js";

// ============================================
// Redis key helpers
// ============================================

const getActiveTokenKey = (jti) => `refresh:token:${jti}`;
const getUsedTokenKey = (jti) => `refresh:used:${jti}`;
const getFamilyKey = (family) => `refresh:family:${family}`;
const getUserFamiliesKey = (userId) => `refresh:user:${userId}:families`;
const getFamilyUserKey = (family) => `refresh:family-user:${family}`;
const getFamilyExpiryKey = (family) => `refresh:family-expiry:${family}`;
const getRevokedFamilyKey = (family) => `refresh:revoked-family:${family}`;

// ============================================
// Helpers
// ============================================

const getCurrentTimestamp = () => Math.floor(Date.now() / 1000);



const executeTransaction = async (callback) => {
    try {
        return await callback();
    } catch (error) {
        const isWatchConflict =
            error?.name === "WatchError" ||
            error?.constructor?.name === "WatchError" ||
            /watched keys has been changed/i.test(error?.message ?? "");

        if (isWatchConflict) {
            return null;
        }

        throw error;
    }
};


const withRedisConnection = async (callback) => {
    const client = redisClient.duplicate();

    try {
        await client.connect();
        return await callback(client);
    } finally {
        if (client.isOpen) {
            await client.quit();
        }
    }
};

// ============================================
// Register a new refresh-token family
// ============================================

const storeRefreshToken = async ({
                                     jti,
                                     family,
                                     userId,
                                     expiresAt
                                 }) => {
    const ttl = expiresAt - getCurrentTimestamp();

    if (ttl <= 0) {
        throw new Error("Refresh token has already expired");
    }

    return withRedisConnection(async (client) => {
        const activeKey = getActiveTokenKey(jti);
        const usedKey = getUsedTokenKey(jti);
        const familyKey = getFamilyKey(family);
        const userFamiliesKey = getUserFamiliesKey(userId);
        const familyUserKey = getFamilyUserKey(family);
        const revokedKey = getRevokedFamilyKey(family);
        const expiryKey = getFamilyExpiryKey(family);

        for (let attempt = 0; attempt < 5; attempt++) {
            await client.watch(
                activeKey,
                usedKey,
                familyKey,
                userFamiliesKey,
                familyUserKey,
                revokedKey,
                expiryKey
            );

            const existing = await client.exists([
                activeKey,
                usedKey,
                familyKey,
                familyUserKey,
                revokedKey,
                expiryKey
            ]);

            if (existing > 0) {
                await client.unwatch();
                throw new Error("Refresh-token identifiers already exist");
            }

            const transaction = client.multi();

            transaction.set(activeKey, family, { EX: ttl });
            transaction.sAdd(familyKey, jti);
            transaction.expire(familyKey, ttl);
            transaction.sAdd(userFamiliesKey, family);
            transaction.set(familyUserKey, String(userId), { EX: ttl });
            transaction.set(expiryKey, String(expiresAt), { EX: ttl });

            const result = await executeTransaction(
                () => transaction.exec()
            );

            if (result !== null) {
                return true;
            }
        }

        throw new Error(
            "Unable to register refresh token due to concurrent modifications"
        );
    });
};

// ============================================
// Check whether a refresh token is active
// ============================================

const isRefreshTokenActive = async (jti) => {
    const exists = await redisClient.exists(getActiveTokenKey(jti));
    return exists === 1;
};

// ============================================
// Rotate a refresh token
// ============================================

const rotateRefreshToken = async ({
                                      oldJti,
                                      newJti,
                                      family,
                                      userId,
                                      newExpiresAt
                                  }) => {
    const now = getCurrentTimestamp();
    const newTtl = newExpiresAt - now;

    if (newTtl <= 0) {
        throw new Error("New refresh token has already expired");
    }

    return withRedisConnection(async (client) => {
        const oldActiveKey = getActiveTokenKey(oldJti);
        const oldUsedKey = getUsedTokenKey(oldJti);
        const newActiveKey = getActiveTokenKey(newJti);
        const newUsedKey = getUsedTokenKey(newJti);

        const familyKey = getFamilyKey(family);
        const familyUserKey = getFamilyUserKey(family);
        const userFamiliesKey = getUserFamiliesKey(userId);
        const familyExpiryKey = getFamilyExpiryKey(family);
        const revokedFamilyKey = getRevokedFamilyKey(family);

        const watchedKeys = [
            oldActiveKey,
            oldUsedKey,
            newActiveKey,
            newUsedKey,
            familyKey,
            familyUserKey,
            userFamiliesKey,
            familyExpiryKey,
            revokedFamilyKey
        ];

        for (let attempt = 0; attempt < 5; attempt++) {
            await client.watch(watchedKeys);

            const [
                activeFamily,
                usedFamily,
                newActiveExists,
                newUsedExists,
                familyUser,
                isFamilyMember,
                isFamilyRegistered,
                familyExpiry,
                isRevoked
            ] = await Promise.all([
                client.get(oldActiveKey),
                client.get(oldUsedKey),
                client.exists(newActiveKey),
                client.exists(newUsedKey),
                client.get(familyUserKey),
                client.sIsMember(familyKey, oldJti),
                client.sIsMember(userFamiliesKey, family),
                client.get(familyExpiryKey),
                client.exists(revokedFamilyKey)
            ]);

            if (isRevoked) {
                await client.unwatch();
                return { success: false, reason: "REVOKED_FAMILY" };
            }

            if (familyUser !== String(userId)) {
                await client.unwatch();
                return { success: false, reason: "USER_MISMATCH" };
            }

            if (!isFamilyRegistered || !familyExpiry) {
                await client.unwatch();
                return { success: false, reason: "INVALID_FAMILY" };
            }

            if (Number(familyExpiry) <= now) {
                await client.unwatch();
                return { success: false, reason: "EXPIRED" };
            }

            if (newActiveExists || newUsedExists) {
                await client.unwatch();
                return { success: false, reason: "NEW_TOKEN_EXISTS" };
            }

            // Normal rotation
            if (activeFamily) {
                if (activeFamily !== family) {
                    await client.unwatch();
                    return { success: false, reason: "FAMILY_MISMATCH" };
                }

                if (!isFamilyMember) {
                    await client.unwatch();
                    return { success: false, reason: "INCONSISTENT" };
                }

                const oldTtl = await client.ttl(oldActiveKey);

                if (oldTtl <= 0) {
                    await client.unwatch();
                    return { success: false, reason: "EXPIRED" };
                }

                const updatedExpiry = Math.max(
                    Number(familyExpiry),
                    newExpiresAt
                );

                const familyTtl = updatedExpiry - now;

                if (familyTtl <= 0) {
                    await client.unwatch();
                    return { success: false, reason: "EXPIRED" };
                }

                const transaction = client.multi();

                transaction.del(oldActiveKey);
                transaction.sRem(familyKey, oldJti);

                transaction.set(oldUsedKey, family, {
                    EX: oldTtl
                });

                transaction.set(newActiveKey, family, {
                    EX: newTtl
                });

                transaction.sAdd(familyKey, newJti);
                transaction.expire(familyKey, familyTtl);
                transaction.expire(familyUserKey, familyTtl);

                transaction.set(familyExpiryKey, String(updatedExpiry), {
                    EX: familyTtl
                });

                const result = await executeTransaction(
                    () => transaction.exec()
                );

                if (result === null) {
                    continue;
                }

                return { success: true, reason: "ROTATED" };
            }

            // Reuse detection
            if (usedFamily) {
                if (usedFamily !== family) {
                    await client.unwatch();
                    return { success: false, reason: "FAMILY_MISMATCH" };
                }

                const familyTtl = Number(familyExpiry) - now;

                if (familyTtl <= 0) {
                    await client.unwatch();
                    return { success: false, reason: "INVALID" };
                }

                const members = await client.sMembers(familyKey);

                const transaction = client.multi();

                for (const jti of members) {
                    transaction.del(getActiveTokenKey(jti));
                }

                transaction.del(familyKey);
                transaction.del(familyUserKey);
                transaction.del(familyExpiryKey);

                transaction.sRem(userFamiliesKey, family);

                transaction.set(revokedFamilyKey, "1", {
                    EX: familyTtl
                });

                const result = await executeTransaction(
                    () => transaction.exec()
                );

                if (result === null) {
                    continue;
                }

                return { success: false, reason: "REUSE" };
            }

            await client.unwatch();
            return { success: false, reason: "INVALID" };
        }

        return {
            success: false,
            reason: "CONCURRENT_MODIFICATION"
        };
    });
};

// ============================================
// Revoke one complete token family
// ============================================

const revokeTokenFamily = async (family) => {
    return withRedisConnection(async (client) => {
        const familyKey = getFamilyKey(family);
        const familyUserKey = getFamilyUserKey(family);
        const revokedKey = getRevokedFamilyKey(family);
        const expiryKey = getFamilyExpiryKey(family);

        for (let attempt = 0; attempt < 5; attempt++) {
            await client.watch(
                familyKey,
                familyUserKey,
                expiryKey,
                revokedKey
            );

            const [members, userId, expiry] = await Promise.all([
                client.sMembers(familyKey),
                client.get(familyUserKey),
                client.get(expiryKey)
            ]);

            const ttl = Number(expiry || 0) - getCurrentTimestamp();

            const transaction = client.multi();

            for (const jti of members) {
                transaction.del(getActiveTokenKey(jti));
            }

            if (userId) {
                transaction.sRem(getUserFamiliesKey(userId), family);
            }

            transaction.del(familyKey);
            transaction.del(familyUserKey);
            transaction.del(expiryKey);

            if (ttl > 0) {
                transaction.set(revokedKey, "1", { EX: ttl });
            }

            const result = await executeTransaction(
                () => transaction.exec()
            );

            if (result !== null) {
                return members.length;
            }
        }

        throw new Error(
            "Unable to revoke token family due to concurrent modifications"
        );
    });
};

// ============================================
// Revoke all sessions belonging to a user
// ============================================

const revokeUserSessions = async (userId) => {
    return withRedisConnection(async (client) => {
        const userFamiliesKey = getUserFamiliesKey(userId);

        for (let attempt = 0; attempt < 5; attempt++) {
            await client.watch(userFamiliesKey);

            const families = await client.sMembers(userFamiliesKey);

            const familyDetails = [];

            for (const family of families) {
                const familyKey = getFamilyKey(family);
                const familyUserKey = getFamilyUserKey(family);
                const familyExpiryKey = getFamilyExpiryKey(family);
                const revokedKey = getRevokedFamilyKey(family);

                await client.watch(
                    familyKey,
                    familyUserKey,
                    familyExpiryKey,
                    revokedKey
                );

                const [members, owner, expiry] = await Promise.all([
                    client.sMembers(familyKey),
                    client.get(familyUserKey),
                    client.get(familyExpiryKey)
                ]);

                familyDetails.push({
                    family,
                    members,
                    owner,
                    expiry
                });
            }

            const transaction = client.multi();
            let revokedCount = 0;

            for (const details of familyDetails) {
                const {
                    family,
                    members,
                    owner,
                    expiry
                } = details;

                if (owner !== String(userId)) {
                    continue;
                }

                const ttl = Number(expiry || 0) - getCurrentTimestamp();

                for (const jti of members) {
                    transaction.del(getActiveTokenKey(jti));
                    revokedCount++;
                }

                transaction.del(getFamilyKey(family));
                transaction.del(getFamilyUserKey(family));
                transaction.del(getFamilyExpiryKey(family));

                if (ttl > 0) {
                    transaction.set(getRevokedFamilyKey(family), "1", {
                        EX: ttl
                    });
                }

                transaction.sRem(userFamiliesKey, family);
            }

            const result = await executeTransaction(
                () => transaction.exec()
            );

            if (result !== null) {
                return revokedCount;
            }
        }

        throw new Error(
            "Unable to revoke user sessions due to concurrent modifications"
        );
    });
};

// ============================================
// Exports
// ============================================

export {
    getActiveTokenKey,
    getUsedTokenKey,
    getFamilyKey,
    getUserFamiliesKey,
    getFamilyExpiryKey,
    storeRefreshToken,
    isRefreshTokenActive,
    rotateRefreshToken,
    revokeTokenFamily,
    revokeUserSessions
};
