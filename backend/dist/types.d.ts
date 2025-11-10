export interface NormalizeRequest {
    drugName?: string;
    ndc?: string;
}
export interface NormalizeResponse {
    rxcui?: string;
    drugName: string;
    normalizedName?: string;
    error?: string;
}
export interface NDCRequest {
    rxcui?: string;
    drugName?: string;
}
export interface NDCInfo {
    ndc: string;
    packageDescription: string;
    packageSize?: number;
    packageSizeUnit?: string;
    active: boolean;
    labelerName?: string;
    productName?: string;
    dosageForm?: string;
}
export interface NDCResponse {
    ndcs: NDCInfo[];
    error?: string;
}
export interface CalculateRequest {
    drugName?: string;
    ndc?: string;
    sig: string;
    daysSupply: number;
}
export interface QuantityBreakdown {
    totalQuantity: number;
    unit: string;
    calculatedFrom: {
        sig: string;
        daysSupply: number;
    };
}
export interface RecommendedNDC {
    ndc: string;
    packageDescription: string;
    packageSize?: number;
    packageSizeUnit?: string;
    quantityNeeded: number;
    packagesNeeded: number;
    reasoning?: string;
    warnings?: string[];
}
export interface CalculateResponse {
    drugName: string;
    rxcui?: string;
    quantityBreakdown: QuantityBreakdown;
    recommendedNDCs: RecommendedNDC[];
    warnings: string[];
    error?: string;
    debugInfo?: {
        steps: Array<{
            step: string;
            message: string;
            timestamp: string;
            data?: any;
        }>;
    };
}
export interface LambdaEvent {
    httpMethod: string;
    path: string;
    headers: Record<string, string>;
    body?: string;
    queryStringParameters?: Record<string, string>;
}
export interface LambdaResponse {
    statusCode: number;
    headers: Record<string, string>;
    body: string;
}
//# sourceMappingURL=types.d.ts.map