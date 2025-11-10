/**
 * Get cached value from S3
 */
export declare function getCache(bucketName: string, key: string): Promise<string | null>;
/**
 * Set cached value in S3
 */
export declare function setCache(bucketName: string, key: string, value: string, ttlSeconds?: number): Promise<void>;
/**
 * Check if cache exists and is valid (for local development without S3)
 */
export declare function checkCacheLocal(key: string): Promise<string | null>;
/**
 * Set cache value locally (for local development without S3)
 */
export declare function setCacheLocal(key: string, value: string, ttlSeconds?: number): Promise<void>;
/**
 * Create cache functions that work in both Lambda (S3) and local (memory) environments
 */
export declare function createCacheFunctions(bucketName?: string): {
    get: (key: string) => Promise<string | null>;
    set: (key: string, value: string, ttl?: number) => Promise<void>;
};
//# sourceMappingURL=cache.d.ts.map