
import { redisClient } from "../../db/redis.js";

// Redis key helpers
const getActiveTokenKey = (jti) => `refresh:token:${jti}`;
const getUsedTokenKey = (jti) => `refresh:used:${jti}`;
const getFamilyKey = (family) => `refresh:family:${family}`;
const getUserFamiliesKey = (userId) => `refresh:user:${userId}:families`;
const getFamilyUserKey = (family) => `refresh:family-user:${family}`;
const getFamilyExpiryKey = (family) => `refresh:family-expiry:${family}`;
const getRevokedFamilyKey = (family) => `refresh:revoked-family:${family}`;

// Register a new refresh-token family
const storeRefreshToken = async ({
                                     jti,
                                     family,
                                     userId,
                                     expiresAt
                                 }) => {
    const now = Math.floor(Date.now() / 1000);
    const ttl = expiresAt - now;

    if (ttl <= 0) {
        throw new Error("Refresh token has already expired");
    }

    const script = `
        if redis.call('EXISTS', KEYS[1]) == 1
            or redis.call('EXISTS', KEYS[2]) == 1
            or redis.call('EXISTS', KEYS[4]) == 1
            or redis.call('EXISTS', KEYS[5]) == 1
            or redis.call('EXISTS', KEYS[6]) == 1 then
            return 0
        end

        redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[4])

        redis.call('SADD', KEYS[2], ARGV[2])
        redis.call('EXPIRE', KEYS[2], ARGV[4])

        redis.call('SADD', KEYS[3], ARGV[1])

        redis.call('SET', KEYS[4], ARGV[3], 'EX', ARGV[4])
        redis.call('SET', KEYS[6], ARGV[5], 'EX', ARGV[4])

        return 1
    `;

    const result = await redisClient.eval(script, {
        keys: [
            getActiveTokenKey(jti),
            getFamilyKey(family),
            getUserFamiliesKey(userId),
            getFamilyUserKey(family),
            getRevokedFamilyKey(family),
            getFamilyExpiryKey(family)
        ],
        arguments: [
            family,
            jti,
            String(userId),
            String(ttl),
            String(expiresAt)
        ]
    });

    if (Number(result) !== 1) {
        throw new Error("Unable to register refresh-token family");
    }
};

// Check whether a refresh token is active
const isRefreshTokenActive = async (jti) => {
    return (await redisClient.exists(getActiveTokenKey(jti))) === 1;
};

// Atomically rotate a refresh token
const rotateRefreshToken = async ({
                                      oldJti,
                                      newJti,
                                      family,
                                      userId,
                                      newExpiresAt
                                  }) => {
    const now = Math.floor(Date.now() / 1000);
    const newTtl = newExpiresAt - now;

    if (newTtl <= 0) {
        throw new Error("New refresh token has already expired");
    }

    const script = `
        if redis.call('EXISTS', KEYS[5]) == 1 then
            return {0, 'REVOKED_FAMILY'}
        end

        local familyUser = redis.call('GET', KEYS[6])

        if familyUser ~= ARGV[4] then
            return {0, 'USER_MISMATCH'}
        end

        if redis.call('SISMEMBER', KEYS[7], ARGV[3]) ~= 1 then
            return {0, 'INVALID_FAMILY'}
        end

        local activeFamily = redis.call('GET', KEYS[1])

        if activeFamily then
            if activeFamily ~= ARGV[3] then
                return {0, 'FAMILY_MISMATCH'}
            end

            if redis.call('SISMEMBER', KEYS[3], ARGV[1]) ~= 1 then
                return {0, 'INCONSISTENT'}
            end

            if redis.call('EXISTS', KEYS[4]) == 1 then
                return {0, 'NEW_TOKEN_EXISTS'}
            end

            local oldTtl = redis.call('TTL', KEYS[1])

            if oldTtl <= 0 then
                return {0, 'EXPIRED'}
            end

            local familyExpiry = tonumber(
                redis.call('GET', KEYS[8]) or '0'
            )

            if familyExpiry <= 0 then
                return {0, 'INVALID_FAMILY'}
            end

            local updatedExpiry = math.max(
                familyExpiry,
                tonumber(ARGV[5])
            )

            local familyTtl = updatedExpiry - tonumber(ARGV[6])

            if familyTtl <= 0 then
                return {0, 'EXPIRED'}
            end

            redis.call('DEL', KEYS[1])
            redis.call('SREM', KEYS[3], ARGV[1])

            redis.call('SET', KEYS[2], activeFamily, 'EX', oldTtl)

            redis.call('SET', KEYS[4], activeFamily, 'EX', ARGV[7])
            redis.call('SADD', KEYS[3], ARGV[2])

            redis.call('EXPIRE', KEYS[3], familyTtl)
            redis.call('EXPIRE', KEYS[6], familyTtl)

            redis.call('SET', KEYS[8], updatedExpiry, 'EX', familyTtl)

            return {1, 'ROTATED'}
        end

        local usedFamily = redis.call('GET', KEYS[2])

        if usedFamily then
            if usedFamily ~= ARGV[3] then
                return {0, 'FAMILY_MISMATCH'}
            end

            local familyExpiry = tonumber(
                redis.call('GET', KEYS[8]) or '0'
            )

            local familyTtl = familyExpiry - tonumber(ARGV[6])

            if familyTtl <= 0 then
                return {0, 'INVALID'}
            end

            local members = redis.call('SMEMBERS', KEYS[3])

            for _, jti in ipairs(members) do
                redis.call('DEL', 'refresh:token:' .. jti)
            end

            redis.call('DEL', KEYS[3])
            redis.call('DEL', KEYS[6])
            redis.call('DEL', KEYS[8])

            redis.call('SREM', KEYS[7], ARGV[3])

            redis.call(
                'SET',
                KEYS[5],
                '1',
                'EX',
                familyTtl
            )

            return {0, 'REUSE'}
        end

        return {0, 'INVALID'}
    `;

    const result = await redisClient.eval(script, {
        keys: [
            getActiveTokenKey(oldJti),
            getUsedTokenKey(oldJti),
            getFamilyKey(family),
            getActiveTokenKey(newJti),
            getRevokedFamilyKey(family),
            getFamilyUserKey(family),
            getUserFamiliesKey(userId),
            getFamilyExpiryKey(family)
        ],
        arguments: [
            oldJti,
            newJti,
            family,
            String(userId),
            String(newExpiresAt),
            String(now),
            String(newTtl)
        ]
    });

    return {
        success: Number(result[0]) === 1,
        reason: result[1]
    };
};

// Revoke one complete family
const revokeTokenFamily = async (family) => {
    const script = `
        local familyExpiry = tonumber(
            redis.call('GET', KEYS[4]) or '0'
        )

        local now = tonumber(ARGV[1])
        local familyTtl = familyExpiry - now

        local members = redis.call('SMEMBERS', KEYS[1])
        local userId = redis.call('GET', KEYS[2])

        for _, jti in ipairs(members) do
            redis.call('DEL', 'refresh:token:' .. jti)
        end

        if userId then
            redis.call(
                'SREM',
                'refresh:user:' .. userId .. ':families',
                ARGV[2]
            )
        end

        redis.call('DEL', KEYS[1])
        redis.call('DEL', KEYS[2])
        redis.call('DEL', KEYS[4])

        if familyTtl > 0 then
            redis.call(
                'SET',
                KEYS[3],
                '1',
                'EX',
                familyTtl
            )
        end

        return #members
    `;

    const result = await redisClient.eval(script, {
        keys: [
            getFamilyKey(family),
            getFamilyUserKey(family),
            getRevokedFamilyKey(family),
            getFamilyExpiryKey(family)
        ],
        arguments: [
            String(Math.floor(Date.now() / 1000)),
            family
        ]
    });

    return Number(result);
};

// Revoke all families belonging to a user
const revokeUserSessions = async (userId) => {
    const script = `
        local families = redis.call('SMEMBERS', KEYS[1])
        local revokedCount = 0
        local now = tonumber(ARGV[1])

        for _, family in ipairs(families) do
            local familyKey = 'refresh:family:' .. family
            local familyUserKey = 'refresh:family-user:' .. family
            local revokedFamilyKey = 'refresh:revoked-family:' .. family
            local familyExpiryKey = 'refresh:family-expiry:' .. family

            local familyExpiry = tonumber(
                redis.call('GET', familyExpiryKey) or '0'
            )

            local familyTtl = familyExpiry - now

            local members = redis.call('SMEMBERS', familyKey)

            for _, jti in ipairs(members) do
                redis.call('DEL', 'refresh:token:' .. jti)
                revokedCount = revokedCount + 1
            end

            redis.call('DEL', familyKey)
            redis.call('DEL', familyUserKey)
            redis.call('DEL', familyExpiryKey)

            if familyTtl > 0 then
                redis.call(
                    'SET',
                    revokedFamilyKey,
                    '1',
                    'EX',
                    familyTtl
                )
            end
        end

        redis.call('DEL', KEYS[1])

        return revokedCount
    `;

    const result = await redisClient.eval(script, {
        keys: [getUserFamiliesKey(userId)],
        arguments: [String(Math.floor(Date.now() / 1000))]
    });

    return Number(result);
};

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
