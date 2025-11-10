import type { LambdaEvent, LambdaResponse } from '../types.js';
/**
 * Login endpoint - verify password and create session
 */
export declare function handler(event: LambdaEvent): Promise<LambdaResponse>;
/**
 * Logout endpoint
 */
export declare function logoutHandler(event: LambdaEvent): Promise<LambdaResponse>;
/**
 * Check if request is authenticated
 */
export declare function requireAuth(event: LambdaEvent): {
    authenticated: boolean;
    token?: string;
};
//# sourceMappingURL=auth.d.ts.map