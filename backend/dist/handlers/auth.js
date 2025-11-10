import { verifyPassword, createSession, validateSession, invalidateSession } from '../utils/auth.js';
/**
 * Login endpoint - verify password and create session
 */
export async function handler(event) {
    const path = event.path;
    if (path === '/api/login' || path === '/login') {
        return loginHandler(event);
    }
    else if (path === '/api/logout' || path === '/logout') {
        return logoutHandler(event);
    }
    return {
        statusCode: 404,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Not found' })
    };
}
async function loginHandler(event) {
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 200, headers, body: '' };
    }
    try {
        if (event.httpMethod !== 'POST') {
            return {
                statusCode: 405,
                headers,
                body: JSON.stringify({ error: 'Method not allowed' })
            };
        }
        const body = JSON.parse(event.body || '{}');
        const { password } = body;
        if (!password) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Password is required' })
            };
        }
        if (verifyPassword(password)) {
            const token = createSession();
            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    success: true,
                    token,
                    message: 'Login successful'
                })
            };
        }
        else {
            return {
                statusCode: 401,
                headers,
                body: JSON.stringify({
                    success: false,
                    error: 'Invalid password'
                })
            };
        }
    }
    catch (error) {
        console.error('Login error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error'
            })
        };
    }
}
/**
 * Logout endpoint
 */
export async function logoutHandler(event) {
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };
    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 200, headers, body: '' };
    }
    try {
        const authHeader = event.headers['authorization'] || event.headers['Authorization'] || '';
        const token = authHeader.replace('Bearer ', '').trim();
        if (token) {
            invalidateSession(token);
        }
        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ success: true, message: 'Logged out' })
        };
    }
    catch (error) {
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error'
            })
        };
    }
}
/**
 * Check if request is authenticated
 */
export function requireAuth(event) {
    const authHeader = event.headers['authorization'] || event.headers['Authorization'] || '';
    const token = authHeader.replace('Bearer ', '').trim();
    if (!token) {
        return { authenticated: false };
    }
    if (validateSession(token)) {
        return { authenticated: true, token };
    }
    return { authenticated: false };
}
//# sourceMappingURL=auth.js.map