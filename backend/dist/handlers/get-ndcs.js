import { getNDCsByDrugName, getNDCByCode } from '../services/fda-ndc.js';
import { createCacheFunctions } from '../utils/cache.js';
import { requireAuth } from './auth.js';
export async function handler(event) {
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, OPTIONS'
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
        if (event.httpMethod !== 'GET') {
            return {
                statusCode: 405,
                headers,
                body: JSON.stringify({ error: 'Method not allowed' })
            };
        }
        const queryParams = event.queryStringParameters || {};
        const { rxcui, drugName, ndc } = queryParams;
        if (!rxcui && !drugName && !ndc) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Either rxcui, drugName, or ndc must be provided' })
            };
        }
        // Create cache functions
        const cacheBucket = process.env.CACHE_BUCKET_NAME;
        const cache = createCacheFunctions(cacheBucket);
        let result;
        if (ndc) {
            result = await getNDCByCode(ndc, cache.get, cache.set);
        }
        else if (drugName) {
            result = await getNDCsByDrugName(drugName, cache.get, cache.set);
        }
        else if (rxcui) {
            // For RxCUI, we'd need to get the drug name first, but for now use drugName lookup
            // In a full implementation, we'd query RxNorm to get drug name from RxCUI
            result = {
                ndcs: [],
                error: 'RxCUI lookup not yet implemented. Please provide drugName or ndc.'
            };
        }
        else {
            result = {
                ndcs: [],
                error: 'Invalid request'
            };
        }
        if (result.error && result.ndcs.length === 0) {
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
        console.error('Get NDCs handler error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error'
            })
        };
    }
}
//# sourceMappingURL=get-ndcs.js.map