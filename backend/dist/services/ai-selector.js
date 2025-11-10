const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
/**
 * Use OpenRouter AI to intelligently select the best NDC(s) from multiple options
 */
export async function selectOptimalNDCs(ndcs, quantityNeeded, unit, daysSupply, sig, apiKey, model = 'openai/gpt-4o-mini') {
    if (ndcs.length === 0) {
        return [];
    }
    // If only one NDC, return it directly
    if (ndcs.length === 1) {
        const ndc = ndcs[0];
        const packagesNeeded = calculatePackagesNeeded(ndc, quantityNeeded);
        return [{
                ndc: ndc.ndc,
                packageDescription: ndc.packageDescription,
                packageSize: ndc.packageSize,
                packageSizeUnit: ndc.packageSizeUnit,
                quantityNeeded,
                packagesNeeded,
                warnings: ndc.active ? [] : ['NDC is inactive']
            }];
    }
    try {
        console.log(`[OpenRouter] Selecting from ${ndcs.length} NDCs`);
        // Prepare NDC data for AI
        const ndcData = ndcs.map((ndc, index) => ({
            index: index + 1,
            ndc: ndc.ndc,
            packageDescription: ndc.packageDescription,
            packageSize: ndc.packageSize,
            packageSizeUnit: ndc.packageSizeUnit,
            active: ndc.active,
            labelerName: ndc.labelerName
        }));
        const prompt = `You are a pharmacy expert helping to select the optimal NDC (National Drug Code) package for a prescription.

Prescription Details:
- SIG (directions): ${sig}
- Days' Supply: ${daysSupply} days
- Total Quantity Needed: ${quantityNeeded} ${unit}

Available NDC Options:
${JSON.stringify(ndcData, null, 2)}

Please analyze these options and select the best NDC(s) that:
1. Match the required quantity as closely as possible (minimize waste)
2. Are active (not expired)
3. Have appropriate package sizes
4. Minimize overfill/underfill

Return your response as a JSON array with this exact format:
[
  {
    "index": 1,
    "reasoning": "Brief explanation of why this NDC is optimal",
    "packagesNeeded": 2,
    "warnings": ["any warnings if applicable"]
  }
]

Only include the JSON array, no other text.`;
        const messages = [
            {
                role: 'system',
                content: 'You are a pharmacy expert specializing in NDC selection and prescription fulfillment. Always respond with valid JSON only.'
            },
            {
                role: 'user',
                content: prompt
            }
        ];
        const requestBody = {
            model,
            messages,
            temperature: 0.3, // Lower temperature for more consistent, logical responses
            max_tokens: 1000
        };
        console.log(`[OpenRouter] Sending request to API...`);
        // Add 30 second timeout for AI call
        const fetchPromise = fetch(OPENROUTER_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                'HTTP-Referer': 'https://github.com/foundation-health/ndc-calculator',
                'X-Title': 'NDC Calculator'
            },
            body: JSON.stringify(requestBody)
        });
        const response = await Promise.race([
            fetchPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('OpenRouter API timeout after 30 seconds')), 30000))
        ]);
        console.log(`[OpenRouter] Response status: ${response.status}`);
        if (!response.ok) {
            throw new Error(`OpenRouter API error: ${response.status} ${response.statusText}`);
        }
        const data = await response.json();
        if (data.error) {
            throw new Error(data.error.message);
        }
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            throw new Error('No response from OpenRouter API');
        }
        // Parse AI response
        let aiSelection = [];
        try {
            // Extract JSON from response (handle cases where AI adds markdown formatting)
            const jsonMatch = content.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                aiSelection = JSON.parse(jsonMatch[0]);
            }
            else {
                aiSelection = JSON.parse(content);
            }
        }
        catch (parseError) {
            console.error('Failed to parse AI response:', content);
            // Fallback to simple selection logic
            return selectNDCsFallback(ndcs, quantityNeeded, unit);
        }
        // Map AI selection to RecommendedNDC format
        const recommended = [];
        for (const selection of aiSelection) {
            const ndcIndex = selection.index - 1;
            if (ndcIndex >= 0 && ndcIndex < ndcs.length) {
                const ndc = ndcs[ndcIndex];
                const packagesNeeded = selection.packagesNeeded || calculatePackagesNeeded(ndc, quantityNeeded);
                const warnings = [...(selection.warnings || [])];
                if (!ndc.active) {
                    warnings.push('NDC is inactive');
                }
                recommended.push({
                    ndc: ndc.ndc,
                    packageDescription: ndc.packageDescription,
                    packageSize: ndc.packageSize,
                    packageSizeUnit: ndc.packageSizeUnit,
                    quantityNeeded,
                    packagesNeeded,
                    reasoning: selection.reasoning,
                    warnings: warnings.length > 0 ? warnings : undefined
                });
            }
        }
        // If AI didn't return valid selections, use fallback
        if (recommended.length === 0) {
            return selectNDCsFallback(ndcs, quantityNeeded, unit);
        }
        return recommended;
    }
    catch (error) {
        console.error('AI selection error:', error);
        // Fallback to simple selection logic
        return selectNDCsFallback(ndcs, quantityNeeded, unit);
    }
}
/**
 * Fallback selection logic when AI is unavailable
 */
function selectNDCsFallback(ndcs, quantityNeeded, unit) {
    // Filter to active NDCs first
    const activeNDCs = ndcs.filter(ndc => ndc.active);
    const candidates = activeNDCs.length > 0 ? activeNDCs : ndcs;
    // Sort by package size closest to quantity needed
    const sorted = [...candidates].sort((a, b) => {
        const aDiff = a.packageSize ? Math.abs(a.packageSize - quantityNeeded) : Infinity;
        const bDiff = b.packageSize ? Math.abs(b.packageSize - quantityNeeded) : Infinity;
        return aDiff - bDiff;
    });
    // Select top 3 candidates
    const topCandidates = sorted.slice(0, 3);
    return topCandidates.map(ndc => {
        const packagesNeeded = calculatePackagesNeeded(ndc, quantityNeeded);
        const warnings = [];
        if (!ndc.active) {
            warnings.push('NDC is inactive');
        }
        const totalQuantity = (ndc.packageSize || 0) * packagesNeeded;
        if (totalQuantity > quantityNeeded * 1.1) {
            warnings.push(`Overfill: ${totalQuantity - quantityNeeded} ${unit} excess`);
        }
        else if (totalQuantity < quantityNeeded * 0.9) {
            warnings.push(`Underfill: ${quantityNeeded - totalQuantity} ${unit} short`);
        }
        return {
            ndc: ndc.ndc,
            packageDescription: ndc.packageDescription,
            packageSize: ndc.packageSize,
            packageSizeUnit: ndc.packageSizeUnit,
            quantityNeeded,
            packagesNeeded,
            reasoning: `Selected based on package size closest to required quantity`,
            warnings: warnings.length > 0 ? warnings : undefined
        };
    });
}
/**
 * Calculate number of packages needed
 */
function calculatePackagesNeeded(ndc, quantityNeeded) {
    if (!ndc.packageSize || ndc.packageSize <= 0) {
        return 1; // Default to 1 if package size unknown
    }
    return Math.ceil(quantityNeeded / ndc.packageSize);
}
//# sourceMappingURL=ai-selector.js.map