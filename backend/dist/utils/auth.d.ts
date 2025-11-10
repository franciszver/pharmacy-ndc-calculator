/**
 * Create a JWT session token
 */
export declare function createSession(): string;
/**
 * Validate a JWT token
 */
export declare function validateSession(token: string | undefined): boolean;
/**
 * Verify password
 */
export declare function verifyPassword(password: string): boolean;
/**
 * Invalidate a session (logout)
 * Note: With JWT, we can't truly invalidate tokens server-side without a blacklist
 * The client should just delete the token from localStorage
 */
export declare function invalidateSession(token: string): void;
//# sourceMappingURL=auth.d.ts.map