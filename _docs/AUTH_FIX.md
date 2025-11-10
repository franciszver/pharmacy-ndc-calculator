# Authentication Fix - JWT Token Implementation

## Problem
The previous authentication implementation used an **in-memory session store**, which doesn't work with AWS Lambda because:
- Each Lambda function has its own isolated memory space
- When a user logs in via `AuthFunction`, the session is stored in that Lambda's memory
- When they make a request to `CalculateFunction`, it's a different Lambda instance that doesn't have access to that session
- Result: **401 Unauthorized** errors even after successful login

## Solution
Replaced in-memory sessions with **JWT (JSON Web Tokens)**:
- ✅ **Stateless**: No server-side session storage needed
- ✅ **Works across Lambda functions**: Token is self-contained and can be verified by any Lambda
- ✅ **Secure**: Tokens are signed and have expiration times
- ✅ **Scalable**: Perfect for serverless architectures

## Changes Made

### 1. Backend Dependencies
Added JWT library:
```json
"dependencies": {
  "jsonwebtoken": "^9.0.2"
},
"devDependencies": {
  "@types/jsonwebtoken": "^9.0.5"
}
```

### 2. Authentication Utility (`backend/src/utils/auth.ts`)
- Replaced in-memory `Map` with JWT token generation and validation
- Tokens are signed with a secret key and expire after 24 hours
- All Lambda functions can validate tokens using the same secret

### 3. Infrastructure (`infrastructure/template.yaml`)
Added new environment variable:
```yaml
Environment:
  Variables:
    JWT_SECRET: !Ref JwtSecret
```

Added new parameter:
```yaml
Parameters:
  JwtSecret:
    Type: String
    Description: JWT secret for token signing (use a strong random string)
    NoEcho: true
    Default: ndc-calculator-secret-change-in-production
```

## How to Deploy the Fix

### Step 1: Generate a Strong JWT Secret
Generate a random secret for production (or use the default for testing):

**PowerShell:**
```powershell
# Generate a random 64-character hex string
-join ((48..57) + (65..90) + (97..122) | Get-Random -Count 64 | ForEach-Object {[char]$_})
```

**Or use this example:**
```
ndc-calculator-jwt-secret-2024-change-this-in-production-abc123xyz
```

### Step 2: Update .env File (for local testing)
Add to your `.env` file:
```env
JWT_SECRET=your-generated-secret-here
```

### Step 3: Deploy to AWS

#### Option A: Quick Deploy (Recommended)
Run the deployment script:
```powershell
.\deploy.ps1
```

When prompted by SAM deploy, you'll need to provide:
- **OpenRouterApiKey**: Your OpenRouter API key (starts with `sk-or-v1-`)
- **AppPassword**: Your application password
- **JwtSecret**: The JWT secret you generated above
- **FrontendBucketName**: `ndc-calculator` (or your bucket name)

#### Option B: Manual Deploy
```powershell
# 1. Build backend
cd backend
npm install
npm run build
cd ..

# 2. Build frontend
cd frontend
npm run build
cd ..

# 3. Build and deploy SAM
cd infrastructure
sam build
sam deploy --guided
```

### Step 4: Update Frontend on S3
After deploying the backend, update the frontend:
```powershell
.\deploy-frontend.ps1
```

## Testing the Fix

### 1. Test Login
```powershell
# Login and get token
$response = Invoke-RestMethod -Uri "https://YOUR-API-GATEWAY-URL.execute-api.us-east-1.amazonaws.com/Prod/api/login" `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"password":"your_password_here"}'

$token = $response.token
Write-Host "Token: $token"
```

### 2. Test Calculator with Token
```powershell
# Use the token to make a calculation
$headers = @{
  "Authorization" = "Bearer $token"
  "Content-Type" = "application/json"
}

$body = @{
  drugName = "lisinopril"
  sig = "take 1 tablet by mouth daily"
  daysSupply = 30
} | ConvertTo-Json

Invoke-RestMethod -Uri "https://YOUR-API-GATEWAY-URL.execute-api.us-east-1.amazonaws.com/Prod/api/calculate" `
  -Method POST `
  -Headers $headers `
  -Body $body
```

### 3. Test via Browser
1. Open your S3 website: http://ndc-calculator.s3-website-us-east-1.amazonaws.com
2. You should be redirected to the login page
3. Enter your password
4. After login, you should be able to use the calculator
5. The token is stored in localStorage and sent with every API request

## Verification

After deployment, verify:
1. ✅ Login page works and returns a token
2. ✅ Calculator page requires authentication
3. ✅ Token works across multiple API calls
4. ✅ Token expires after 24 hours
5. ✅ Logout clears the token from localStorage

## Security Notes

### Production Recommendations:
1. **Use a strong JWT secret**: Generate a cryptographically secure random string
2. **Store secrets securely**: Use AWS Secrets Manager or Parameter Store instead of CloudFormation parameters
3. **Enable HTTPS only**: Ensure your frontend is served over HTTPS (use CloudFront)
4. **Implement token refresh**: Add a refresh token mechanism for long-lived sessions
5. **Add rate limiting**: Protect the login endpoint from brute force attacks
6. **Token blacklist**: For logout to work properly, implement a token blacklist in DynamoDB

### Current Security Features:
- ✅ Passwords are not echoed in CloudFormation (NoEcho: true)
- ✅ JWT tokens expire after 24 hours
- ✅ Tokens are signed and verified cryptographically
- ✅ CORS is properly configured
- ✅ Authorization header is used (not cookies)

## Troubleshooting

### Still getting 401 errors?
1. Check that the JWT_SECRET is the same across all Lambda functions
2. Verify the token is being sent in the Authorization header
3. Check browser console for token in localStorage: `localStorage.getItem('ndc_calculator_auth_token')`
4. Test login endpoint directly to ensure it returns a valid token

### Token not persisting?
1. Check browser localStorage
2. Ensure you're on the same domain (not mixing http/https)
3. Clear browser cache and try again

### Login works but calculator still fails?
1. Check CloudWatch logs for the Lambda functions
2. Verify all Lambda functions have the JWT_SECRET environment variable
3. Ensure the token is being included in the Authorization header

## Next Steps

After successful deployment:
1. Test all functionality
2. Set up monitoring and alerts
3. Consider implementing token refresh
4. Add rate limiting to login endpoint
5. Move secrets to AWS Secrets Manager
6. Set up CloudFront for HTTPS and better performance

