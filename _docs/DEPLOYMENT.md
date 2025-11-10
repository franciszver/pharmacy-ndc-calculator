# Deployment Guide

Complete guide for deploying the NDC Calculator to AWS.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Deploy](#quick-deploy)
- [Step-by-Step Deployment](#step-by-step-deployment)
- [Post-Deployment](#post-deployment)
- [Troubleshooting](#troubleshooting)
- [Architecture](#architecture)

## Prerequisites

Before deploying, ensure you have:

- ✅ AWS CLI configured with appropriate credentials
- ✅ AWS SAM CLI installed
- ✅ Node.js 18+ and npm
- ✅ OpenRouter API key
- ✅ Application password (for user login)
- ✅ JWT secret (strong random string for token signing)

### Verify Prerequisites

```powershell
# Check AWS CLI
aws --version

# Check SAM CLI
sam --version

# Check AWS credentials
aws sts get-caller-identity

# Check Node.js
node --version  # Should be 18+
```

## Quick Deploy

The fastest way to deploy is using the PowerShell script:

```powershell
.\deploy.ps1
```

This script will:
- ✅ Check prerequisites (AWS CLI, SAM CLI)
- ✅ Build backend (TypeScript → JavaScript)
- ✅ Build frontend (SvelteKit)
- ✅ Run SAM build (package Lambda functions)
- ✅ Prompt for deployment parameters
- ✅ Deploy to AWS

## Step-by-Step Deployment

### Step 1: Build Backend

```powershell
cd backend
npm install
npm run build
cd ..
```

This compiles TypeScript to JavaScript in the `backend/dist/` directory.

**Important:** The `backend/dist/` folder must exist and contain compiled JavaScript files before running `sam build`.

### Step 2: Build Frontend

```powershell
cd frontend
npm install
npm run build
cd ..
```

This creates a production build in the `frontend/build/` directory.

### Step 3: Deploy Infrastructure

```powershell
cd infrastructure
sam build
sam deploy --guided
```

During `sam deploy --guided`, you'll be prompted for:

| Parameter | Example Value | Notes |
|-----------|--------------|-------|
| **Stack Name** | `ndc-calculator` | Choose a unique name |
| **AWS Region** | `us-east-1` | Your preferred region |
| **OpenRouterApiKey** | `sk-or-v1-...` | From OpenRouter dashboard |
| **AppPassword** | `YourSecurePassword123!` | For app login |
| **JwtSecret** | `your-random-secret-here` | Strong random string |
| **FrontendBucketName** | `ndc-calculator-frontend-2024` | Must be globally unique |
| **Confirm changes** | `Y` | Review changeset first |
| **Allow SAM CLI IAM role creation** | `Y` | Required for Lambda execution |
| **Save arguments to config** | `Y` | Saves for next deployment |

**Important Security Notes:**
- **AppPassword**: Choose a strong password. This is what users will enter to access the application.
- **JwtSecret**: Generate a cryptographically secure random string. You can use:
  ```powershell
  # PowerShell - generate random secret
  -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 64 | ForEach-Object {[char]$_})
  ```

### Step 4: Note the Outputs

After deployment completes, note these outputs from CloudFormation:

- **ApiUrl**: Your API Gateway endpoint (e.g., `https://xxxxx.execute-api.us-east-1.amazonaws.com/Prod`)
- **FrontendUrl**: Your S3 static website URL (if configured)

### Step 5: Upload Frontend to S3

After deployment, upload the frontend build:

```powershell
# Replace YOUR-BUCKET-NAME with the bucket name you specified
aws s3 sync frontend/build s3://YOUR-BUCKET-NAME --delete
```

**Or use the deployment script:**

```powershell
.\deploy-frontend.ps1
```

### Step 6: Configure Frontend API Endpoint

Update the frontend configuration to point to your API Gateway:

1. Create or update `frontend/public/config.js`:
```javascript
window.APP_CONFIG = {
  API_BASE_URL: 'https://YOUR-API-GATEWAY-URL.execute-api.us-east-1.amazonaws.com/Prod'
};
```

2. Rebuild and redeploy the frontend:
```powershell
cd frontend
npm run build
cd ..
aws s3 sync frontend/build s3://YOUR-BUCKET-NAME --delete
```

### Step 7: Access Your Application

After deployment, access your application at:

```
http://YOUR-BUCKET-NAME.s3-website-us-east-1.amazonaws.com
```

Or if you've configured a custom domain:
```
https://your-domain.com
```

**Login Flow:**
1. Users will be redirected to `/login` if not authenticated
2. Enter the password you set in `AppPassword`
3. After login, users can access the calculator

## Post-Deployment

### Verify Deployment

#### Check Lambda Functions

```powershell
aws lambda list-functions --query "Functions[?contains(FunctionName, 'ndc-calculator')].FunctionName"
```

Should show 4 functions:
- `ndc-calculator-AuthFunction-...`
- `ndc-calculator-CalculateFunction-...`
- `ndc-calculator-NormalizeFunction-...`
- `ndc-calculator-GetNDCsFunction-...`

#### Test API Endpoint

```powershell
# Get API URL from SAM output
$API_URL = "https://xxxxx.execute-api.us-east-1.amazonaws.com/Prod"

# Test login
curl -X POST "$API_URL/api/login" `
  -H "Content-Type: application/json" `
  -d '{"password":"YourPassword"}'

# Should return: {"success":true,"token":"..."}
```

#### Check CloudWatch Logs

```powershell
# View recent logs for AuthFunction
aws logs tail /aws/lambda/ndc-calculator-AuthFunction-XXXXX --follow
```

Look for successful execution, no "Cannot find module" errors.

### Update Frontend Config

If you need to update the API endpoint after deployment:

1. Edit `frontend/public/config.js` with the correct API URL
2. Rebuild: `cd frontend && npm run build`
3. Redeploy: `aws s3 sync frontend/build s3://YOUR-BUCKET-NAME --delete`

## Troubleshooting

### Build Errors

**Error: "Cannot find module 'dist/handlers/auth'"**

**Cause:** Backend wasn't built before SAM build

**Solution:**
```powershell
cd backend
npm run build
cd ..\infrastructure
sam build
```

**Error: "make: command not found"**

**Cause:** This error should not occur with the current setup. The project uses SAM's default Node.js packaging, not Makefiles.

**If you see this error:**
- Ensure you're using the latest version of the code
- The project no longer requires `make` (see WINDOWS_FIX.md for details)

### Deployment Errors

**Error: Stack is in ROLLBACK_COMPLETE state**

**Cause:** Previous deployment failed

**Solution:**
```powershell
# Delete the failed stack
aws cloudformation delete-stack --stack-name ndc-calculator --region us-east-1

# Wait for deletion (2-5 minutes), then redeploy
cd infrastructure
sam deploy --guided
```

**Error: SAM deploy fails with permissions error**

**Solution:**
```powershell
# Check AWS credentials
aws sts get-caller-identity

# Ensure you have permissions to create:
# - Lambda functions
# - API Gateway
# - S3 buckets
# - CloudFormation stacks
# - IAM roles
```

### Frontend Issues

**Frontend not loading**

**Solution:**
- Verify S3 bucket has static website hosting enabled
- Check bucket policy allows public read access
- Verify files were uploaded: `aws s3 ls s3://YOUR-BUCKET-NAME`
- Check S3 bucket website configuration

**Can't login**

**Solution:**
- Verify `APP_PASSWORD` matches what you set during deployment
- Check Lambda environment variables in AWS Console
- Review CloudWatch logs for errors
- Ensure password matches exactly (case-sensitive)

**API Returns 401**

**Solution:**
- Check if session token is being sent in Authorization header
- Verify token hasn't expired (tokens expire after 24 hours)
- Check backend logs for authentication errors
- Clear browser localStorage and login again

### Authentication Issues

**Still getting 401 errors after login?**

1. Check that the JWT_SECRET is the same across all Lambda functions
2. Verify the token is being sent in the Authorization header
3. Check browser console for token in localStorage: `localStorage.getItem('ndc_calculator_auth_token')`
4. Test login endpoint directly to ensure it returns a valid token

**Token not persisting?**

1. Check browser localStorage
2. Ensure you're on the same domain (not mixing http/https)
3. Clear browser cache and try again

## Architecture

### Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    User's Browser                       │
└────────────────────┬────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│              S3 Static Website                          │
│  - SvelteKit Frontend                                   │
│  - Client-side Routing                                  │
│  - Token Storage                                        │
└────────────────────┬────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│              API Gateway                                │
│  - REST API with CORS                                   │
│  - /api/login, /api/logout (public)                     │
│  - /api/calculate, /api/normalize, /api/ndcs (protected)│
└────────────────────┬────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│           Lambda Functions (Node.js 20)                 │
│  ✅ AuthFunction - Login/logout                         │
│  ✅ CalculateFunction - Main calculation                │
│  ✅ NormalizeFunction - Drug normalization             │
│  ✅ GetNDCsFunction - NDC retrieval                    │
└────────────────────┬────────────────────────────────────┘
                     │
                     ↓
┌─────────────────────────────────────────────────────────┐
│         External APIs & S3 Cache                        │
│  - RxNorm API (NIH)                                     │
│  - FDA NDC API                                          │
│  - OpenRouter AI (GPT-4o-mini)                          │
│  - S3 Cache Bucket                                      │
└─────────────────────────────────────────────────────────┘
```

### Build Process

```
TypeScript Source (src/)
         ↓
    npm run build
         ↓
Compiled JavaScript (dist/)
         ↓
    sam build
         ↓
Lambda Package (dist/ + node_modules)
         ↓
    sam deploy
         ↓
AWS Lambda (runs compiled JavaScript) ✅
```

**Key Points:**
- `backend/dist/` is tracked in git (required for SAM deployment)
- `.samignore` excludes TypeScript source files during SAM build
- SAM uses default Node.js packaging (no Makefile required)

## Cost Estimate

With authentication, estimated costs for moderate usage (1000 requests/month):

- **S3 Static Hosting**: ~$0.50/month
- **Lambda**: ~$0.20/month
- **API Gateway**: ~$3.50/month
- **OpenRouter**: ~$0.50/month (varies by usage)

**Total**: < $5/month for moderate usage

## Security Considerations

### Current Implementation
- Simple password-based authentication
- JWT tokens with 24-hour expiration
- Tokens stored in browser localStorage
- Password stored in environment variable

### For Production Use
Consider upgrading to:
- AWS Cognito for user management
- DynamoDB for session storage (instead of in-memory)
- Password hashing (bcrypt)
- Rate limiting on login endpoint
- HTTPS only (CloudFront with SSL certificate)
- AWS Secrets Manager for sensitive credentials

## Next Steps

After successful deployment:

1. Set up a custom domain (optional)
2. Configure CloudFront for better performance and HTTPS
3. Set up CloudWatch alarms for monitoring
4. Consider adding rate limiting
5. Set up automated backups if using DynamoDB for sessions
6. Move secrets to AWS Secrets Manager

## Additional Resources

- [Setup Guide](../SETUP.md) - Detailed setup instructions
- [Troubleshooting Guide](TROUBLESHOOTING.md) - Common issues and solutions
- [Security Model](SECURITY_MODEL.md) - Security architecture details
- [Windows Fix](WINDOWS_FIX.md) - Windows-specific deployment notes
