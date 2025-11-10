import { normalizeDrugName, getRxCUIFromNDC } from '../services/rxnorm.js';
import { getNDCsByDrugName, getNDCByCode } from '../services/fda-ndc.js';
import { selectOptimalNDCs } from '../services/ai-selector.js';
import { calculateQuantity, detectQuantityIssues } from '../utils/quantity-calc.js';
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
        const { drugName, ndc, sig, daysSupply } = body;
        // Validate input
        if (!sig || !daysSupply) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'sig and daysSupply are required' })
            };
        }
        if (!drugName && !ndc) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Either drugName or ndc must be provided' })
            };
        }
        console.log('Calculate request received:', { drugName, ndc, sig, daysSupply });
        // Create cache functions
        const cacheBucket = process.env.CACHE_BUCKET_NAME;
        const cache = createCacheFunctions(cacheBucket);
        // Debug info collection
        const debugSteps = [];
        // Step 1: Normalize drug name to get RxCUI
        console.log('Step 1: Normalizing drug name...');
        debugSteps.push({
            step: '1',
            message: 'Normalizing drug name...',
            timestamp: new Date().toISOString()
        });
        let normalizedDrug;
        try {
            if (ndc) {
                normalizedDrug = await getRxCUIFromNDC(ndc, cache.get, cache.set);
            }
            else if (drugName) {
                normalizedDrug = await normalizeDrugName(drugName, cache.get, cache.set);
            }
            console.log('Normalization result:', normalizedDrug);
            debugSteps.push({
                step: '1',
                message: 'Normalization complete',
                timestamp: new Date().toISOString(),
                data: {
                    rxcui: normalizedDrug?.rxcui,
                    normalizedName: normalizedDrug?.normalizedName
                    // Note: No sensitive data included
                }
            });
        }
        catch (error) {
            console.error('Normalization error:', error);
            debugSteps.push({
                step: '1',
                message: 'Normalization error',
                timestamp: new Date().toISOString(),
                data: { error: error instanceof Error ? error.message : 'Unknown error' }
            });
            throw error;
        }
        if (normalizedDrug?.error || !normalizedDrug?.rxcui) {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({
                    drugName: drugName || ndc || 'Unknown',
                    quantityBreakdown: {
                        totalQuantity: 0,
                        unit: 'unknown',
                        calculatedFrom: { sig, daysSupply }
                    },
                    recommendedNDCs: [],
                    warnings: [`Failed to normalize drug: ${normalizedDrug?.error || 'Unknown error'}`],
                    error: normalizedDrug?.error || 'Failed to normalize drug'
                })
            };
        }
        // Step 2: Calculate required quantity
        console.log('Step 2: Calculating quantity...');
        debugSteps.push({
            step: '2',
            message: 'Calculating quantity...',
            timestamp: new Date().toISOString()
        });
        const quantityBreakdown = calculateQuantity(sig, daysSupply);
        console.log('Quantity breakdown:', quantityBreakdown);
        debugSteps.push({
            step: '2',
            message: 'Quantity calculated',
            timestamp: new Date().toISOString(),
            data: quantityBreakdown
        });
        if (quantityBreakdown.totalQuantity === 0) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({
                    drugName: normalizedDrug.drugName,
                    rxcui: normalizedDrug.rxcui,
                    quantityBreakdown,
                    recommendedNDCs: [],
                    warnings: ['Could not parse SIG to determine quantity'],
                    error: 'Invalid SIG format'
                })
            };
        }
        // Step 3: Get available NDCs
        console.log('Step 3: Getting NDCs...');
        debugSteps.push({
            step: '3',
            message: 'Getting NDCs...',
            timestamp: new Date().toISOString()
        });
        let ndcResponse;
        try {
            if (ndc) {
                ndcResponse = await getNDCByCode(ndc, cache.get, cache.set);
            }
            else {
                ndcResponse = await getNDCsByDrugName(normalizedDrug.normalizedName || normalizedDrug.drugName, cache.get, cache.set);
            }
            console.log('NDC response:', { count: ndcResponse.ndcs?.length, error: ndcResponse.error });
            debugSteps.push({
                step: '3',
                message: `NDC response: { count: ${ndcResponse.ndcs?.length || 0}, error: ${ndcResponse.error || 'undefined'}`,
                timestamp: new Date().toISOString(),
                data: { count: ndcResponse.ndcs?.length || 0, error: ndcResponse.error }
            });
        }
        catch (error) {
            console.error('NDC retrieval error:', error);
            debugSteps.push({
                step: '3',
                message: 'NDC retrieval error',
                timestamp: new Date().toISOString(),
                data: { error: error instanceof Error ? error.message : 'Unknown error' }
            });
            throw error;
        }
        if (ndcResponse.error && ndcResponse.ndcs.length === 0) {
            return {
                statusCode: 404,
                headers,
                body: JSON.stringify({
                    drugName: normalizedDrug.drugName,
                    rxcui: normalizedDrug.rxcui,
                    quantityBreakdown,
                    recommendedNDCs: [],
                    warnings: [`No NDCs found: ${ndcResponse.error}`],
                    error: ndcResponse.error
                })
            };
        }
        // Step 4: Use AI to select optimal NDCs
        console.log('Step 4: Selecting optimal NDCs with AI...');
        debugSteps.push({
            step: '4',
            message: 'Step 4: Selecting optimal NDCs with AI...',
            timestamp: new Date().toISOString()
        });
        const openRouterKey = process.env.OPENROUTER_API_KEY;
        const openRouterModel = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
        if (!openRouterKey) {
            console.error('OpenRouter API key not configured');
            debugSteps.push({
                step: '4',
                message: 'OpenRouter API key not configured',
                timestamp: new Date().toISOString()
            });
            return {
                statusCode: 500,
                headers,
                body: JSON.stringify({
                    error: 'OpenRouter API key not configured',
                    debugInfo: { steps: debugSteps }
                })
            };
        }
        let recommendedNDCs = [];
        try {
            console.log('Calling OpenRouter AI...');
            debugSteps.push({
                step: '4',
                message: 'Calling OpenRouter AI...',
                timestamp: new Date().toISOString()
            });
            debugSteps.push({
                step: '4',
                message: `[OpenRouter] Selecting from ${ndcResponse.ndcs.length} NDCs`,
                timestamp: new Date().toISOString()
            });
            debugSteps.push({
                step: '4',
                message: '[OpenRouter] Sending request to API...',
                timestamp: new Date().toISOString()
            });
            // Note: API key is never included in debug output for security
            recommendedNDCs = await selectOptimalNDCs(ndcResponse.ndcs, quantityBreakdown.totalQuantity, quantityBreakdown.unit, daysSupply, sig, openRouterKey, openRouterModel);
            console.log('AI selection complete:', recommendedNDCs.length, 'recommendations');
            debugSteps.push({
                step: '4',
                message: `[OpenRouter] Response status: 200`,
                timestamp: new Date().toISOString()
            });
            debugSteps.push({
                step: '4',
                message: `AI selection complete: ${recommendedNDCs.length} recommendations`,
                timestamp: new Date().toISOString()
            });
        }
        catch (aiError) {
            console.error('AI selection error:', aiError);
            debugSteps.push({
                step: '4',
                message: 'AI selection error',
                timestamp: new Date().toISOString(),
                data: { error: aiError instanceof Error ? aiError.message : 'Unknown error' }
            });
            // Continue with fallback selection
        }
        // If AI selection failed, use fallback
        if (recommendedNDCs.length === 0 && ndcResponse.ndcs.length > 0) {
            // Simple fallback: select first active NDC or first NDC
            const activeNDCs = ndcResponse.ndcs.filter(ndc => ndc.active);
            const candidates = activeNDCs.length > 0 ? activeNDCs : ndcResponse.ndcs;
            recommendedNDCs = candidates.slice(0, 3).map(ndc => {
                const packagesNeeded = ndc.packageSize
                    ? Math.ceil(quantityBreakdown.totalQuantity / ndc.packageSize)
                    : 1;
                const quantityIssue = detectQuantityIssues(quantityBreakdown.totalQuantity, ndc.packageSize, packagesNeeded);
                const warnings = [];
                if (!ndc.active) {
                    warnings.push('NDC is inactive');
                }
                if (quantityIssue && quantityIssue.type !== 'exact') {
                    warnings.push(quantityIssue.message);
                }
                return {
                    ndc: ndc.ndc,
                    packageDescription: ndc.packageDescription,
                    packageSize: ndc.packageSize,
                    packageSizeUnit: ndc.packageSizeUnit,
                    quantityNeeded: quantityBreakdown.totalQuantity,
                    packagesNeeded,
                    reasoning: 'Selected based on availability',
                    warnings: warnings.length > 0 ? warnings : undefined
                };
            });
        }
        // Collect all warnings
        const warnings = [];
        if (ndcResponse.ndcs.some(ndc => !ndc.active)) {
            warnings.push('Some NDCs are inactive');
        }
        recommendedNDCs.forEach(rec => {
            if (rec.warnings) {
                warnings.push(...rec.warnings);
            }
        });
        const response = {
            drugName: normalizedDrug.normalizedName || normalizedDrug.drugName,
            rxcui: normalizedDrug.rxcui,
            quantityBreakdown,
            recommendedNDCs,
            warnings: [...new Set(warnings)], // Remove duplicates
            debugInfo: {
                steps: debugSteps
            }
        };
        return {
            statusCode: 200,
            headers,
            body: JSON.stringify(response)
        };
    }
    catch (error) {
        console.error('Calculate handler error:', error);
        console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: error instanceof Error ? error.message : 'Internal server error',
                details: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.stack : String(error)) : undefined
            })
        };
    }
}
//# sourceMappingURL=calculate.js.map