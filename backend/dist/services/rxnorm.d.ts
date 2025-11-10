import type { NormalizeResponse } from '../types.js';
/**
 * Normalize drug name to RxCUI using RxNorm API
 */
export declare function normalizeDrugName(drugName: string, cache?: (key: string) => Promise<string | null>, setCache?: (key: string, value: string, ttl?: number) => Promise<void>, isRetry?: boolean): Promise<NormalizeResponse>;
/**
 * Get RxCUI from NDC (if NDC is provided instead of drug name)
 */
export declare function getRxCUIFromNDC(ndc: string, cache?: (key: string) => Promise<string | null>, setCache?: (key: string, value: string, ttl?: number) => Promise<void>): Promise<NormalizeResponse>;
//# sourceMappingURL=rxnorm.d.ts.map