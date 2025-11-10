import type { NormalizeResponse } from '../types.js';

const RXNORM_BASE_URL = 'https://rxnav.nlm.nih.gov/REST';

interface RxNormApproxMatch {
  rxcui: string;
  score: string;
  rank: string;
}

interface RxNormApproxMatchResponse {
  approxGroup?: {
    candidate?: Array<{
      rxcui: string;
      score: string;
      rank: string;
      rxaui?: string;
      name?: string;
    }>;
  };
}

interface RxNormPropertiesResponse {
  properties?: {
    name?: string;
    rxcui?: string;
  };
}

/**
 * Normalize drug name to RxCUI using RxNorm API
 */
export async function normalizeDrugName(
  drugName: string,
  cache?: (key: string) => Promise<string | null>,
  setCache?: (key: string, value: string, ttl?: number) => Promise<void>,
  isRetry: boolean = false
): Promise<NormalizeResponse> {
  const cacheKey = `rxnorm:${drugName.toLowerCase().trim()}`;

  // Check cache first
  if (cache) {
    const cached = await cache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  try {
    console.log(`[RxNorm] Looking up drug: ${drugName}`);
    // Use approximate match API for drug name lookup
    const fetchPromise = fetch(
      `${RXNORM_BASE_URL}/approximateTerm.json?term=${encodeURIComponent(drugName)}&maxEntries=5`
    );
    
    // Add 10 second timeout
    const response = await Promise.race([
      fetchPromise,
      new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error('RxNorm API timeout after 10 seconds')), 10000)
      )
    ]) as Response;
    
    console.log(`[RxNorm] Response status: ${response.status}`);

    if (!response.ok) {
      throw new Error(`RxNorm API error: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();

    // Handle different response structures
    let candidates: any[] = [];
    // Note: RxNorm API uses "approximateGroup" (not "approxGroup")
    if (data.approximateGroup?.candidate) {
      candidates = Array.isArray(data.approximateGroup.candidate) 
        ? data.approximateGroup.candidate 
        : [data.approximateGroup.candidate];
    } else if (data.approxGroup?.candidate) {
      // Fallback for alternative response structure
      candidates = Array.isArray(data.approxGroup.candidate) 
        ? data.approxGroup.candidate 
        : [data.approxGroup.candidate];
    } else if (data.candidate) {
      candidates = Array.isArray(data.candidate) ? data.candidate : [data.candidate];
    } else if (data.approximateTerm?.candidate) {
      candidates = Array.isArray(data.approximateTerm.candidate)
        ? data.approximateTerm.candidate
        : [data.approximateTerm.candidate];
    }
    
    console.log(`[RxNorm] Found ${candidates.length} candidates`);

    if (!candidates || candidates.length === 0) {
      // Only try spelling suggestions if this is not already a retry
      if (!isRetry) {
        try {
          const spellResponse = await fetch(
            `${RXNORM_BASE_URL}/spellingsuggestions.json?name=${encodeURIComponent(drugName)}`
          );
          
          if (spellResponse.ok) {
            const spellData: any = await spellResponse.json();
            if (spellData.suggestionGroup?.suggestionList?.suggestion) {
              const suggestions = Array.isArray(spellData.suggestionGroup.suggestionList.suggestion)
                ? spellData.suggestionGroup.suggestionList.suggestion
                : [spellData.suggestionGroup.suggestionList.suggestion];
              
              // Filter out the original drug name to prevent infinite loops
              const newSuggestions = suggestions.filter((s: string) => 
                s.toLowerCase().trim() !== drugName.toLowerCase().trim()
              );
              
              if (newSuggestions.length > 0) {
                console.log(`[RxNorm] Trying spelling suggestion: ${newSuggestions[0]}`);
                // Try the first suggestion with retry flag
                return normalizeDrugName(newSuggestions[0], cache, setCache, true);
              }
            }
          }
        } catch (spellError) {
          console.log('[RxNorm] Spelling suggestions failed, continuing with error');
        }
      }
      
      return {
        drugName,
        error: `No matching drug found for: ${drugName}. Try using the full drug name or checking spelling.`
      };
    }

    const bestMatch = candidates[0];
    const rxcui = bestMatch.rxcui;

    // Get drug properties to get the normalized name
    const propsResponse = await fetch(`${RXNORM_BASE_URL}/rxcui/${rxcui}/properties.json`);
    if (!propsResponse.ok) {
      // If properties fetch fails, still return the RxCUI
      const result: NormalizeResponse = {
        rxcui,
        drugName,
        normalizedName: drugName
      };

      // Cache the result
      if (setCache) {
        await setCache(cacheKey, JSON.stringify(result), 3600); // 1 hour TTL
      }

      return result;
    }

    const propsData: any = await propsResponse.json();
    const normalizedName = propsData.properties?.name || drugName;

    const result: NormalizeResponse = {
      rxcui,
      drugName,
      normalizedName
    };

    // Cache the result
    if (setCache) {
      await setCache(cacheKey, JSON.stringify(result), 3600); // 1 hour TTL
    }

    return result;
  } catch (error) {
    console.error('RxNorm API error:', error);
    return {
      drugName,
      error: error instanceof Error ? error.message : 'Failed to normalize drug name'
    };
  }
}

/**
 * Get RxCUI from NDC (if NDC is provided instead of drug name)
 */
export async function getRxCUIFromNDC(
  ndc: string,
  cache?: (key: string) => Promise<string | null>,
  setCache?: (key: string, value: string, ttl?: number) => Promise<void>
): Promise<NormalizeResponse> {
  const cacheKey = `rxnorm:ndc:${ndc.replace(/-/g, '')}`;

  // Check cache first
  if (cache) {
    const cached = await cache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  try {
    // Format NDC (remove dashes, ensure 11 digits)
    const formattedNDC = ndc.replace(/-/g, '').padStart(11, '0');

    const response = await fetch(
      `${RXNORM_BASE_URL}/ndcstatus.json?ndc=${formattedNDC}`
    );

    if (!response.ok) {
      throw new Error(`RxNorm API error: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();

    if (!data.ndcStatus || !data.ndcStatus.rxcui) {
      return {
        drugName: ndc,
        error: `No RxCUI found for NDC: ${ndc}`
      };
    }

    const rxcui = data.ndcStatus.rxcui;

    // Get drug properties
    const propsResponse = await fetch(`${RXNORM_BASE_URL}/rxcui/${rxcui}/properties.json`);
    const propsData: any = await propsResponse.json();
    const drugName = propsData.properties?.name || ndc;

    const result: NormalizeResponse = {
      rxcui,
      drugName,
      normalizedName: drugName
    };

    // Cache the result
    if (setCache) {
      await setCache(cacheKey, JSON.stringify(result), 3600); // 1 hour TTL
    }

    return result;
  } catch (error) {
    console.error('RxNorm NDC lookup error:', error);
    return {
      drugName: ndc,
      error: error instanceof Error ? error.message : 'Failed to get RxCUI from NDC'
    };
  }
}

