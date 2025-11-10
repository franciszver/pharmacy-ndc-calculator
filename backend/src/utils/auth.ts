import jwt from 'jsonwebtoken';

// Simple password-based authentication
const APP_PASSWORD = process.env.APP_PASSWORD || '';

// JWT secret - in production, this should be a strong random string stored in environment variables
const JWT_SECRET = process.env.JWT_SECRET || 'ndc-calculator-secret-change-in-production';

const SESSION_DURATION = '24h'; // 24 hours

interface TokenPayload {
  authenticated: boolean;
  iat?: number;
  exp?: number;
}

/**
 * Create a JWT session token
 */
export function createSession(): string {
  const payload: TokenPayload = {
    authenticated: true
  };
  
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: SESSION_DURATION
  });
}

/**
 * Validate a JWT token
 */
export function validateSession(token: string | undefined): boolean {
  if (!token) return false;
  
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    return decoded.authenticated === true;
  } catch (error) {
    // Token is invalid or expired
    return false;
  }
}

/**
 * Verify password
 */
export function verifyPassword(password: string): boolean {
  if (!APP_PASSWORD) {
    // If no password is set, allow access (for development)
    console.warn('WARNING: APP_PASSWORD not set, allowing all access');
    return true;
  }
  
  return password === APP_PASSWORD;
}

/**
 * Invalidate a session (logout)
 * Note: With JWT, we can't truly invalidate tokens server-side without a blacklist
 * The client should just delete the token from localStorage
 */
export function invalidateSession(token: string): void {
  // With JWT, we can't invalidate tokens server-side without a blacklist
  // The token will expire naturally, or the client can delete it
  // For a production system, you might want to implement a token blacklist in DynamoDB
  console.log('Logout requested - client should delete token');
}

