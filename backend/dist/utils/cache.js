import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
const s3Client = new S3Client({
    region: process.env.AWS_REGION || 'us-east-1'
});
/**
 * Get cached value from S3
 */
export async function getCache(bucketName, key) {
    try {
        const command = new GetObjectCommand({
            Bucket: bucketName,
            Key: `cache/${key}`
        });
        const response = await s3Client.send(command);
        if (!response.Body) {
            return null;
        }
        // Check if cache is expired
        if (response.Metadata?.expiresAt) {
            const expiresAt = parseInt(response.Metadata.expiresAt, 10);
            if (Date.now() > expiresAt) {
                // Cache expired, return null
                return null;
            }
        }
        const bodyString = await response.Body.transformToString();
        return bodyString;
    }
    catch (error) {
        // If object doesn't exist, that's fine
        if (error.name === 'NoSuchKey' || error.name === 'NotFound') {
            return null;
        }
        console.error('Cache get error:', error);
        return null;
    }
}
/**
 * Set cached value in S3
 */
export async function setCache(bucketName, key, value, ttlSeconds = 3600) {
    try {
        const expiresAt = Date.now() + (ttlSeconds * 1000);
        const command = new PutObjectCommand({
            Bucket: bucketName,
            Key: `cache/${key}`,
            Body: value,
            ContentType: 'application/json',
            Metadata: {
                expiresAt: expiresAt.toString(),
                ttl: ttlSeconds.toString()
            }
        });
        await s3Client.send(command);
    }
    catch (error) {
        console.error('Cache set error:', error);
        // Don't throw - caching is optional
    }
}
/**
 * Check if cache exists and is valid (for local development without S3)
 */
export async function checkCacheLocal(key) {
    // For local development, we can use in-memory cache or skip
    // This is a simple in-memory cache for local dev
    if (typeof global.__localCache === 'undefined') {
        global.__localCache = new Map();
    }
    const cache = global.__localCache;
    const cached = cache.get(key);
    if (cached && Date.now() < cached.expiresAt) {
        return cached.value;
    }
    if (cached) {
        cache.delete(key); // Remove expired entry
    }
    return null;
}
/**
 * Set cache value locally (for local development without S3)
 */
export async function setCacheLocal(key, value, ttlSeconds = 3600) {
    if (typeof global.__localCache === 'undefined') {
        global.__localCache = new Map();
    }
    const cache = global.__localCache;
    const expiresAt = Date.now() + (ttlSeconds * 1000);
    cache.set(key, { value, expiresAt });
}
/**
 * Create cache functions that work in both Lambda (S3) and local (memory) environments
 */
export function createCacheFunctions(bucketName) {
    const isLocal = !bucketName || process.env.NODE_ENV === 'development';
    if (isLocal) {
        return {
            get: (key) => checkCacheLocal(key),
            set: (key, value, ttl) => setCacheLocal(key, value, ttl)
        };
    }
    return {
        get: (key) => getCache(bucketName, key),
        set: (key, value, ttl) => setCache(bucketName, key, value, ttl)
    };
}
//# sourceMappingURL=cache.js.map