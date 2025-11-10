/**
 * Parse SIG (directions) and calculate total quantity needed
 * Examples:
 * - "Take 1 tablet by mouth twice daily" with 30 days = 60 tablets
 * - "Take 2 tablets every 8 hours" with 7 days = 42 tablets
 * - "Take 5 ml by mouth 3 times daily" with 10 days = 150 ml
 */
export function calculateQuantity(sig, daysSupply) {
    // Normalize SIG to lowercase for parsing
    const normalizedSig = sig.toLowerCase().trim();
    // Extract dosage amount (number before unit)
    const dosageMatch = normalizedSig.match(/(\d+(?:\.\d+)?)\s*(tablet|tab|pill|cap|capsule|ml|mg|g|unit|units|dose|doses)/i);
    if (!dosageMatch) {
        // If we can't parse, try to extract just a number
        const numberMatch = normalizedSig.match(/(\d+(?:\.\d+)?)/);
        if (numberMatch) {
            const amount = parseFloat(numberMatch[1]);
            return {
                totalQuantity: amount * daysSupply, // Assume once daily if frequency unclear
                unit: 'units',
                calculatedFrom: {
                    sig,
                    daysSupply
                }
            };
        }
        // Fallback: return error
        return {
            totalQuantity: 0,
            unit: 'unknown',
            calculatedFrom: {
                sig,
                daysSupply
            }
        };
    }
    const dosageAmount = parseFloat(dosageMatch[1]);
    const unit = normalizeUnit(dosageMatch[2]);
    // Extract frequency
    let frequencyPerDay = 1; // Default to once daily
    // Common frequency patterns
    if (normalizedSig.match(/(twice|two times|2x|bid|b\.i\.d\.)/i)) {
        frequencyPerDay = 2;
    }
    else if (normalizedSig.match(/(three times|thrice|3x|tid|t\.i\.d\.)/i)) {
        frequencyPerDay = 3;
    }
    else if (normalizedSig.match(/(four times|4x|qid|q\.i\.d\.)/i)) {
        frequencyPerDay = 4;
    }
    else if (normalizedSig.match(/(every 6 hours|q6h|q\.6\.h\.)/i)) {
        frequencyPerDay = 4; // 24/6 = 4 times per day
    }
    else if (normalizedSig.match(/(every 8 hours|q8h|q\.8\.h\.)/i)) {
        frequencyPerDay = 3; // 24/8 = 3 times per day
    }
    else if (normalizedSig.match(/(every 12 hours|q12h|q\.12\.h\.)/i)) {
        frequencyPerDay = 2; // 24/12 = 2 times per day
    }
    else if (normalizedSig.match(/(every 4 hours|q4h|q\.4\.h\.)/i)) {
        frequencyPerDay = 6; // 24/4 = 6 times per day
    }
    else if (normalizedSig.match(/(once daily|once a day|qd|q\.d\.|daily)/i)) {
        frequencyPerDay = 1;
    }
    else if (normalizedSig.match(/(as needed|prn|p\.r\.n\.)/i)) {
        // For PRN, estimate based on typical usage (e.g., 2-3 times per day)
        frequencyPerDay = 2.5;
    }
    const totalQuantity = dosageAmount * frequencyPerDay * daysSupply;
    return {
        totalQuantity: Math.ceil(totalQuantity), // Round up to be safe
        unit,
        calculatedFrom: {
            sig,
            daysSupply
        }
    };
}
/**
 * Normalize unit names to standard format
 */
function normalizeUnit(unit) {
    const normalized = unit.toLowerCase().trim();
    const unitMap = {
        'tablet': 'tablets',
        'tab': 'tablets',
        'pill': 'tablets',
        'cap': 'capsules',
        'capsule': 'capsules',
        'ml': 'ml',
        'mg': 'mg',
        'g': 'g',
        'gram': 'g',
        'unit': 'units',
        'units': 'units',
        'dose': 'doses',
        'doses': 'doses'
    };
    return unitMap[normalized] || normalized;
}
/**
 * Detect overfill/underfill scenarios
 */
export function detectQuantityIssues(quantityNeeded, packageSize, packagesNeeded) {
    if (!packageSize) {
        return null; // Can't determine without package size
    }
    const totalQuantity = packageSize * packagesNeeded;
    const difference = totalQuantity - quantityNeeded;
    const percentDifference = (difference / quantityNeeded) * 100;
    // Consider >10% overfill or underfill as an issue
    if (percentDifference > 10) {
        return {
            type: 'overfill',
            amount: difference,
            message: `Overfill: ${difference.toFixed(0)} units excess (${percentDifference.toFixed(1)}% over)`
        };
    }
    else if (percentDifference < -10) {
        return {
            type: 'underfill',
            amount: Math.abs(difference),
            message: `Underfill: ${Math.abs(difference).toFixed(0)} units short (${Math.abs(percentDifference).toFixed(1)}% under)`
        };
    }
    else if (Math.abs(percentDifference) < 1) {
        return {
            type: 'exact',
            amount: 0,
            message: 'Exact match'
        };
    }
    return null; // Within acceptable range
}
//# sourceMappingURL=quantity-calc.js.map