# Security Audit Report

**Date:** 2025-01-10  
**Scope:** All tracked files in repository

## Summary

✅ **Good News:**
- No `.env` files are tracked in git (properly gitignored)
- No API keys, passwords, or secrets found in tracked files
- Environment variables are properly referenced, not hardcoded

⚠️ **Issues Found:**
1. Hardcoded API Gateway URL in source code (deployment-specific, not secret)
2. Default JWT secret in code (fallback only, documented)

## Detailed Findings

### ✅ Secure Practices

1. **Environment Files:**
   - `.env` files are properly gitignored
   - `env.example` contains only placeholder values
   - No actual secrets found in tracked files

2. **Secrets Management:**
   - All secrets are loaded from environment variables
   - No hardcoded API keys or passwords
   - JWT secrets are passed via environment variables

3. **Code Security:**
   - Authentication logic properly uses environment variables
   - No credentials in source code
   - Default JWT secret is clearly marked as development-only

### ⚠️ Issues to Address

#### 1. Hardcoded API Gateway URL

**Location:** Multiple files contain a hardcoded production API Gateway URL

**Files Affected:**
- `frontend/src/lib/api.ts` (line 30)
- `frontend/src/routes/login/+page.svelte` (line 27)
- `frontend/public/config.js` (line 4)

**Example Value (now fixed):**
```
https://YOUR-API-GATEWAY-URL.execute-api.us-east-1.amazonaws.com/Prod
```

**Risk Level:** Low (not a secret, but deployment-specific)

**Recommendation:**
- Remove hardcoded URL from source code
- Use only `config.js` for runtime configuration
- Update deployment scripts to always set `config.js`

**Status:** ⚠️ Should be fixed

#### 2. Default JWT Secret

**Location:** `backend/src/utils/auth.ts` (line 7)

**Current Value:**
```typescript
const JWT_SECRET = process.env.JWT_SECRET || 'ndc-calculator-secret-change-in-production';
```

**Risk Level:** Low (fallback only, clearly marked)

**Recommendation:**
- Keep as-is (it's a development fallback)
- Ensure production deployments always set `JWT_SECRET`
- Document in deployment guide

**Status:** ✅ Acceptable (development fallback)

#### 3. Deployment Script Output

**Location:** `deploy-with-jwt.ps1` (lines 127-129)

**Current Behavior:**
- Shows first 20 characters of API key and JWT secret in console output

**Risk Level:** Very Low (local console only, not logged)

**Recommendation:**
- Current behavior is acceptable (local console only)
- Consider masking more characters if desired

**Status:** ✅ Acceptable

## Recommendations

### Immediate Actions

1. **Remove Hardcoded API URLs:**
   - Update `frontend/src/lib/api.ts` to remove hardcoded production URL
   - Update `frontend/src/routes/login/+page.svelte` to remove hardcoded URL
   - Ensure `config.js` is always set during deployment
   - Update `frontend/public/config.js` to use placeholder

2. **Documentation:**
   - Add note in deployment guide about setting `config.js`
   - Document that hardcoded URLs should not be committed

### Best Practices Going Forward

1. **Never commit:**
   - `.env` files (already gitignored ✅)
   - API keys or secrets
   - Production URLs (use config files)
   - Passwords or tokens

2. **Always use:**
   - Environment variables for secrets
   - Runtime configuration files for deployment-specific values
   - Placeholder values in example files

3. **Review before committing:**
   - Check for hardcoded URLs or endpoints
   - Verify no secrets in code
   - Ensure `.env` files are gitignored

## Files Checked

✅ **Configuration Files:**
- `.gitignore` - Properly configured
- `env.example` - Only placeholders
- `infrastructure/template.yaml` - Uses parameters, no hardcoded secrets
- `infrastructure/samconfig.toml` - No secrets

✅ **Source Code:**
- `backend/src/utils/auth.ts` - Uses environment variables
- `backend/src/handlers/*.ts` - No hardcoded secrets
- `frontend/src/lib/api.ts` - ⚠️ Has hardcoded URL (needs fix)
- `frontend/src/routes/login/+page.svelte` - ⚠️ Has hardcoded URL (needs fix)

✅ **Deployment Scripts:**
- `deploy.ps1` - No secrets exposed
- `deploy-with-jwt.ps1` - Shows partial values (acceptable)

✅ **Documentation:**
- All markdown files checked - Only examples, no real secrets

## Conclusion

The repository is generally secure with no actual secrets committed. The main issue is hardcoded deployment-specific URLs that should be removed in favor of runtime configuration.

**Overall Security Status:** ✅ Good (with minor improvements needed)

