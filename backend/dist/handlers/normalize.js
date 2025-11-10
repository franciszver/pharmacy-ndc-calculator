import { normalizeDrugName, getRxCUIFromNDC } from '../services/rxnorm.js';
import { createCacheFunctions } from '../utils/cache.js';
import { requireAuth } from './auth.js';
export async function handler(event) {
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };
    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers,
            body: ''
        };
    }
    // Check authentication
    const auth = requireAuth(event);
    if (!auth.authenticated) {
        return {
            statusCode: 401,
            headers,
            body: JSON.stringify({ error: 'Unauthorized - Please login' })
        };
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
        const { drugName, ndc } = body;
        if (!drugName && !ndc) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Either drugName or ndc must be provided' })
            };
        }
        // Create cache functions
        const cacheBucket = process.env.CACHE_BUCKET_NAME;
        const cache = createCacheFunctions(cacheBucket);
        let result;
        if (ndc) {
            result = await getRxCUIFromNDC(ndc, cache.get, cache.set);
        }
        else if (drugName) {
            result = await normalizeDrugName(drugName, cache.get, cache.set);
        }
        else {
            result = {
                drugName: drugName || ndc || 'Unknown',
                error: 'Invalid request'
            };
        }
        if (result.error) {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify(result)
            };
        }
        return {
            statusCode: 200,
            headers,
            body: JSON.stringify(result)
        };
    }
    catch (error) {
        console.error('Normalize handler error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error'
            })
        };
    }
}
//# sourceMappingURL=normalize.js.map