import { getNDCsByDrugName } from '../services/fda-ndc.js';
import { calculateQuantity } from '../utils/quantity-calc.js';
import { createCacheFunctions } from '../utils/cache.js';
export async function handler(event) {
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
        const body = JSON.parse(event.body || '{}');
        const { drugName, sig, daysSupply } = body;
        console.log('Simple calculate - skipping RxNorm, going straight to FDA');
        // Calculate quantity
        const quantityBreakdown = calculateQuantity(sig, daysSupply);
        // Get NDCs directly from FDA (skip RxNorm)
        const cache = createCacheFunctions(process.env.CACHE_BUCKET_NAME);
        const ndcResponse = await getNDCsByDrugName(drugName, cache.get, cache.set);
        // Simple selection (first active NDC)
        const recommendedNDCs = ndcResponse.ndcs.slice(0, 3).map(ndc => ({
            ndc: ndc.ndc,
            packageDescription: ndc.packageDescription,
            packageSize: ndc.packageSize,
            packageSizeUnit: ndc.packageSizeUnit,
            quantityNeeded: quantityBreakdown.totalQuantity,
            packagesNeeded: ndc.packageSize ? Math.ceil(quantityBreakdown.totalQuantity / ndc.packageSize) : 1,
            reasoning: 'Selected based on availability'
        }));
        const response = {
            drugName,
            quantityBreakdown,
            recommendedNDCs,
            warnings: []
        };
        return { statusCode: 200, headers, body: JSON.stringify(response) };
    }
    catch (error) {
        console.error('Error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: error instanceof Error ? error.message : 'Error' })
        };
    }
}
//# sourceMappingURL=calculate-simple.js.map