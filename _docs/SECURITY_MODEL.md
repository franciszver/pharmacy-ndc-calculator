# Security Model Explanation

## Current Protection (Application-Level)

Your endpoints ARE protected, but at the **Lambda function level**, not API Gateway level.

### How It Works:

1. **Auth Endpoints (Login/Logout)** - MUST be public
   - `/api/login` - Public (users need to access this to log in)
   - `/api/logout` - Public (users need to access this to log out)
   - These endpoints verify the password themselves

2. **Protected Endpoints** - Protected by Lambda middleware
   - `/api/calculate` - Protected ✅
   - `/api/normalize` - Protected ✅
   - `/api/ndcs` - Protected ✅
   
   Each of these handlers calls `requireAuth(event)` at the start:
   ```typescript
   const auth = requireAuth(event);
   if (!auth.authenticated) {
     return { statusCode: 401, ... };
   }
   ```

### Security Flow:

1. User calls `/api/login` with password → Gets token
2. Frontend stores token in localStorage
3. Frontend sends token in `Authorization: Bearer <token>` header
4. Protected endpoints check token → Return 401 if invalid

### Current Protection Level:

✅ **Application-Level Protection** (Lambda functions check auth)
- Anyone can call the API Gateway endpoints
- But Lambda functions reject requests without valid tokens
- Returns 401 Unauthorized if no/invalid token

## Option: Add API Gateway-Level Protection

If you want **extra security** at the API Gateway level, we can add a **Lambda Authorizer** that:
- Validates tokens before requests reach your Lambda functions
- Rejects unauthorized requests at the API Gateway level
- Provides defense in depth

This would:
- ✅ Block unauthorized requests earlier (at API Gateway)
- ✅ Reduce Lambda invocations for unauthorized requests (saves cost)
- ✅ Add an extra layer of security
- ❌ Adds complexity
- ❌ Slightly increases latency (authorizer runs first)

## Recommendation

**Current setup is secure enough** for most use cases:
- Your Lambda functions validate tokens
- Unauthorized requests get 401 responses
- Tokens expire after 24 hours
- Password is required to get tokens

**Add API Gateway authorizer if:**
- You want to block requests before they hit Lambda (cost savings)
- You need defense in depth
- You're handling highly sensitive data

Would you like me to add an API Gateway Lambda Authorizer for extra protection?

