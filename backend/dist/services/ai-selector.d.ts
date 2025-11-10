import type { NDCInfo, RecommendedNDC } from '../types.js';
/**
 * Use OpenRouter AI to intelligently select the best NDC(s) from multiple options
 */
export declare function selectOptimalNDCs(ndcs: NDCInfo[], quantityNeeded: number, unit: string, daysSupply: number, sig: string, apiKey: string, model?: string): Promise<RecommendedNDC[]>;
//# sourceMappingURL=ai-selector.d.ts.map