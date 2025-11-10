import type { NDCInfo, NDCResponse } from '../types.js';

const FDA_NDC_BASE_URL = 'https://api.fda.gov/drug/ndc.json';

interface FDANDCResult {
  product_ndc?: string;
  package_ndc?: string;
  product_type?: string;
  brand_name?: string;
  generic_name?: string;
  dosage_form?: string;
  route?: string[];
  marketing_category?: string;
  application_number?: string;
  labeler_name?: string;
  active_ingredient?: Array<{
    name: string;
    strength: string;
  }>;
  packaging?: Array<{
    package_ndc: string;
    description: string;
    marketing_start_date?: string;
    marketing_end_date?: string;
  }>;
  listing_expiration_date?: string;
}

interface FDANDCResponse {
  meta?: {
    disclaimer?: string;
    terms?: string;
    license?: string;
    last_updated?: string;
    results?: {
      skip: number;
      limit: number;
      total: number;
    };
  };
  results?: FDANDCResult[];
}

/**
 * Retrieve NDCs from FDA NDC Directory API
 * Note: FDA API doesn't directly support RxCUI lookup, so we search by drug name
 */
export async function getNDCsByDrugName(
  drugName: string,
  cache?: (key: string) => Promise<string | null>,
  setCache?: (key: string, value: string, ttl?: number) => Promise<void>
): Promise<NDCResponse> {
  const cacheKey = `fda:${drugName.toLowerCase().trim()}`;

  // Check cache first
  if (cache) {
    const cached = await cache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  try {
    console.log(`[FDA] Looking up NDCs for: ${drugName}`);
    // Search FDA API by drug name - use correct field names: brand_name, generic_name, or active_ingredients.name
    const searchTerm = encodeURIComponent(drugName);
    // Try multiple search strategies
    const url = `${FDA_NDC_BASE_URL}?search=brand_name:"${searchTerm}"+OR+generic_name:"${searchTerm}"+OR+active_ingredients.name:"${searchTerm}"&limit=100`;
    console.log(`[FDA] Request URL: ${url}`);

    // Add 15 second timeout
    const fetchPromise = fetch(url);
    const response = await Promise.race([
      fetchPromise,
      new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error('FDA API timeout after 15 seconds')), 15000)
      )
    ]) as Response;
    
    console.log(`[FDA] Response status: ${response.status}`);

    if (!response.ok) {
      throw new Error(`FDA API error: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();

    if (!data.results || data.results.length === 0) {
      return {
        ndcs: [],
        error: `No NDCs found for drug: ${drugName}`
      };
    }

    const ndcInfos: NDCInfo[] = [];

    for (const result of data.results) {
      // Check if product is active (no expiration date or future expiration)
      const isActive = !result.listing_expiration_date ||
        new Date(result.listing_expiration_date) > new Date();

      // Extract package information
      if (result.packaging && result.packaging.length > 0) {
        for (const pkg of result.packaging) {
          // Parse package description to extract size
          const packageSize = parsePackageSize(pkg.description);

      ndcInfos.push({
        ndc: pkg.package_ndc || result.package_ndc || result.product_ndc || '',
        packageDescription: pkg.description,
        packageSize: packageSize?.size,
        packageSizeUnit: packageSize?.unit,
        active: isActive,
        labelerName: result.labeler_name,
        productName: result.brand_name || result.generic_name,
        dosageForm: result.dosage_form
      });
        }
      } else {
        // If no packaging info, use product NDC
        ndcInfos.push({
          ndc: result.product_ndc || result.package_ndc || '',
          packageDescription: result.dosage_form || 'Unknown',
          active: isActive,
          labelerName: result.labeler_name,
          productName: result.brand_name || result.generic_name,
          dosageForm: result.dosage_form
        });
      }
    }

    // Filter to only active NDCs
    const activeNDCs = ndcInfos.filter(ndc => ndc.active);

    const responseData: NDCResponse = {
      ndcs: activeNDCs.length > 0 ? activeNDCs : ndcInfos // Return active if available, otherwise all
    };

    // Cache the result
    if (setCache) {
      await setCache(cacheKey, JSON.stringify(responseData), 3600); // 1 hour TTL
    }

    return responseData;
  } catch (error) {
    console.error('FDA NDC API error:', error);
    return {
      ndcs: [],
      error: error instanceof Error ? error.message : 'Failed to retrieve NDCs from FDA API'
    };
  }
}

/**
 * Get NDCs by specific NDC code
 */
export async function getNDCByCode(
  ndc: string,
  cache?: (key: string) => Promise<string | null>,
  setCache?: (key: string, value: string, ttl?: number) => Promise<void>
): Promise<NDCResponse> {
  const cacheKey = `fda:ndc:${ndc.replace(/-/g, '')}`;

  // Check cache first
  if (cache) {
    const cached = await cache(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  try {
    // Format NDC (FDA API expects format: 12345-678-90)
    const formattedNDC = formatNDC(ndc);
    const url = `${FDA_NDC_BASE_URL}?search=package_ndc:"${formattedNDC}"+OR+product_ndc:"${formattedNDC}"&limit=1`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`FDA API error: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();

    if (!data.results || data.results.length === 0) {
      return {
        ndcs: [],
        error: `NDC not found: ${ndc}`
      };
    }

    const result = data.results[0];
    const isActive = !result.listing_expiration_date ||
      new Date(result.listing_expiration_date) > new Date();

    const packageSize = result.packaging?.[0]?.description
      ? parsePackageSize(result.packaging[0].description)
      : null;

    const ndcInfo: NDCInfo = {
      ndc: result.package_ndc || result.product_ndc || formattedNDC,
      packageDescription: result.packaging?.[0]?.description || result.dosage_form || 'Unknown',
      packageSize: packageSize?.size,
      packageSizeUnit: packageSize?.unit,
      active: isActive,
      labelerName: result.labeler_name,
      productName: result.brand_name || result.generic_name,
      dosageForm: result.dosage_form
    };

    const responseData: NDCResponse = {
      ndcs: [ndcInfo]
    };

    // Cache the result
    if (setCache) {
      await setCache(cacheKey, JSON.stringify(responseData), 3600); // 1 hour TTL
    }

    return responseData;
  } catch (error) {
    console.error('FDA NDC lookup error:', error);
    return {
      ndcs: [],
      error: error instanceof Error ? error.message : 'Failed to retrieve NDC from FDA API'
    };
  }
}

/**
 * Parse package size from description string
 * Examples: "100 TABLET in 1 BOTTLE", "30 ML in 1 VIAL"
 */
function parsePackageSize(description: string): { size: number; unit: string } | null {
  const match = description.match(/(\d+)\s+(\w+)/i);
  if (match) {
    return {
      size: parseInt(match[1], 10),
      unit: match[2].toUpperCase()
    };
  }
  return null;
}

/**
 * Format NDC to standard format (5-4-2 or 4-4-2)
 */
function formatNDC(ndc: string): string {
  // Remove all non-digits
  const digits = ndc.replace(/\D/g, '');

  if (digits.length === 11) {
    // Format as 5-4-2
    return `${digits.slice(0, 5)}-${digits.slice(5, 9)}-${digits.slice(9)}`;
  } else if (digits.length === 10) {
    // Format as 4-4-2
    return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
  }

  return ndc; // Return as-is if can't format
}

