import type { NDCResponse } from '../types.js';
/**
 * Retrieve NDCs from FDA NDC Directory API
 * Note: FDA API doesn't directly support RxCUI lookup, so we search by drug name
 */
export declare function getNDCsByDrugName(drugName: string, cache?: (key: string) => Promise<string | null>, setCache?: (key: string, value: string, ttl?: number) => Promise<void>): Promise<NDCResponse>;
/**
 * Get NDCs by specific NDC code
 */
export declare function getNDCByCode(ndc: string, cache?: (key: string) => Promise<string | null>, setCache?: (key: string, value: string, ttl?: number) => Promise<void>): Promise<NDCResponse>;
//# sourceMappingURL=fda-ndc.d.ts.map