import type { QuantityBreakdown } from '../types.js';
/**
 * Parse SIG (directions) and calculate total quantity needed
 * Examples:
 * - "Take 1 tablet by mouth twice daily" with 30 days = 60 tablets
 * - "Take 2 tablets every 8 hours" with 7 days = 42 tablets
 * - "Take 5 ml by mouth 3 times daily" with 10 days = 150 ml
 */
export declare function calculateQuantity(sig: string, daysSupply: number): QuantityBreakdown;
/**
 * Detect overfill/underfill scenarios
 */
export declare function detectQuantityIssues(quantityNeeded: number, packageSize: number | undefined, packagesNeeded: number): {
    type: 'overfill' | 'underfill' | 'exact' | 'unknown';
    amount: number;
    message: string;
} | null;
//# sourceMappingURL=quantity-calc.d.ts.map