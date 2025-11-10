# Troubleshooting Guide

Common issues and solutions for the NDC Calculator.

## Table of Contents

- [Build Issues](#build-issues)
- [Deployment Issues](#deployment-issues)
- [Authentication Issues](#authentication-issues)
- [API Issues](#api-issues)
- [Frontend Issues](#frontend-issues)
- [SAM Build Fix](#sam-build-fix)
- [Windows-Specific Issues](#windows-specific-issues)

## Build Issues

### Backend not starting

**Symptoms:**
- Backend server won't start
- Port 3000 already in use
- Missing dependencies

**Solutions:**

1. **Check that port 3000 is not in use:**
   ```powershell
   # Windows
   netstat -ano | findstr :3000
   
   # Kill process if needed
   taskkill /PID <PID> /F
   ```

2. **Verify `.env` file exists in project root:**
   ```powershell
   Test-Path .env
   # Should return: True
   ```

3. **Check Node.js version:**
   ```powershell
   node --version  # Should be 18+
   ```

4. **Reinstall dependencies:**
   ```powershell
   cd backend
   npm install
   cd ..
   ```

### Frontend can't connect to backend

**Symptoms:**
- Frontend shows connection errors
- CORS errors in browser console
- API requests fail

**Solutions:**

1. **Verify backend is running on port 3000:**
   ```powershell
   # Check if backend is running
   curl http://localhost:3000/api/login
   ```

2. **Check `frontend/.env` has correct API URL:**
   ```env
   VITE_API_BASE_URL=http://localhost:3000
   ```

3. **Check browser console for CORS errors:**
   - Open browser DevTools (F12)
   - Check Console tab for errors
   - Check Network tab for failed requests

4. **Verify the backend server is accepting connections:**
   - Check backend console for startup messages
   - Ensure no firewall is blocking port 3000

### TypeScript compilation errors

**Symptoms:**
- `npm run build` fails
- Type errors in console

**Solutions:**

1. **Check TypeScript version:**
   ```powershell
   cd backend
   npm list typescript
   ```

2. **Clean and rebuild:**
   ```powershell
   cd backend
   Remove-Item -Recurse -Force dist
   npm run build
   ```

3. **Check for missing type definitions:**
   ```powershell
   npm install --save-dev @types/node
   ```

## Deployment Issues

### SAM build fails

**Error: "Cannot find module 'dist/handlers/auth'"**

**Cause:** Backend wasn't built before SAM build, or `dist/` folder is missing

**Solution:**
```powershell
# 1. Build backend first
cd backend
npm run build

# 2. Verify dist/ exists
Test-Path dist\handlers\auth.js
# Should return: True

# 3. Then run SAM build
cd ..\infrastructure
sam build
```

**Error: "make: command not found"**

**Cause:** This error should NOT occur with the current setup. The project no longer uses Makefiles.

**If you see this error:**
- Ensure you're using the latest version of the code
- The project uses SAM's default Node.js packaging
- See [Windows Fix](WINDOWS_FIX.md) for details

**Solution:**
```powershell
# Verify you don't have an old Makefile
Test-Path backend\Makefile
# Should return: False

# If it returns True, you have an old version
# Update to the latest code that uses .samignore instead
```

**Error: Stack is in ROLLBACK_COMPLETE state**

**Cause:** Previous deployment failed, CloudFormation cannot update a stack in this state

**Solution:**
```powershell
# 1. Delete the failed stack
aws cloudformation delete-stack --stack-name ndc-calculator --region us-east-1

# 2. Wait for deletion (2-5 minutes)
# Check status:
aws cloudformation describe-stacks --stack-name ndc-calculator --region us-east-1

# 3. When stack is deleted (you'll get an error saying it doesn't exist), redeploy:
cd infrastructure
sam deploy --guided
```

**Error: SAM deploy fails with permissions error**

**Cause:** Insufficient AWS permissions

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

### Lambda execution errors

**Error: "Runtime.ImportModuleError: Cannot find module 'dist/handlers/auth'"**

**Cause:** SAM packaged TypeScript source files instead of compiled JavaScript

**Solution:**
This should be fixed in the current version. If you see this:

1. **Verify backend/dist/ exists:**
   ```powershell
   Test-Path backend\dist\handlers\auth.js
   # Should return: True
   ```

2. **Check .samignore exists:**
   ```powershell
   Test-Path backend\.samignore
   # Should return: True
   ```

3. **Clear SAM cache and rebuild:**
   ```powershell
   cd infrastructure
   Remove-Item -Recurse -Force .aws-sam
   sam build
   sam deploy
   ```

**Error: Lambda timeout**

**Cause:** API calls taking too long

**Solution:**
- Check CloudWatch logs for slow API calls
- Verify external APIs (RxNorm, FDA, OpenRouter) are responding
- Consider increasing Lambda timeout in `template.yaml`

## Authentication Issues

### Can't login

**Symptoms:**
- Login page shows "Invalid password"
- 401 errors after login

**Solutions:**

1. **Verify `APP_PASSWORD` matches:**
   - Check `.env` file in project root
   - Check Lambda environment variables in AWS Console
   - Ensure password matches exactly (case-sensitive)

2. **Check CloudWatch logs:**
   ```powershell
   aws logs tail /aws/lambda/ndc-calculator-AuthFunction-XXXXX --follow
   ```

3. **Test login endpoint directly:**
   ```powershell
   $response = Invoke-RestMethod -Uri "https://YOUR-API-URL/api/login" `
     -Method POST `
     -ContentType "application/json" `
     -Body '{"password":"your_password"}'
   
   Write-Host $response.token
   ```

### Session expired

**Symptoms:**
- User was logged in but now getting 401 errors
- Token expired message

**Solutions:**

1. **Sessions last 24 hours:**
   - User needs to login again
   - This is expected behavior

2. **Clear browser localStorage:**
   ```javascript
   // In browser console
   localStorage.removeItem('ndc_calculator_auth_token')
   ```

3. **Login again:**
   - Go to `/login` page
   - Enter password again

### API Returns 401

**Symptoms:**
- Calculator requests return 401 Unauthorized
- Token not being sent

**Solutions:**

1. **Check if token is being sent:**
   - Open browser DevTools (F12)
   - Check Network tab
   - Look for `Authorization: Bearer <token>` header

2. **Verify token hasn't expired:**
   - Tokens expire after 24 hours
   - Login again to get a new token

3. **Check backend logs:**
   ```powershell
   aws logs tail /aws/lambda/ndc-calculator-CalculateFunction-XXXXX --follow
   ```

4. **Verify JWT_SECRET matches:**
   - All Lambda functions must use the same JWT_SECRET
   - Check environment variables in AWS Console

### Still getting 401 errors after login?

**Solutions:**

1. **Check JWT_SECRET is the same across all Lambda functions:**
   - AWS Console → Lambda → Each function → Configuration → Environment variables
   - All should have the same `JWT_SECRET` value

2. **Verify token is being sent in Authorization header:**
   - Browser DevTools → Network tab
   - Check request headers for `Authorization: Bearer <token>`

3. **Check browser localStorage:**
   ```javascript
   // In browser console
   localStorage.getItem('ndc_calculator_auth_token')
   ```

4. **Test login endpoint directly:**
   ```powershell
   # Login and get token
   $response = Invoke-RestMethod -Uri "https://YOUR-API-URL/api/login" `
     -Method POST `
     -ContentType "application/json" `
     -Body '{"password":"your_password"}'
   
   $token = $response.token
   
   # Use token
   $headers = @{
     "Authorization" = "Bearer $token"
     "Content-Type" = "application/json"
   }
   
   Invoke-RestMethod -Uri "https://YOUR-API-URL/api/calculate" `
     -Method POST `
     -Headers $headers `
     -Body '{"drugName":"lisinopril","sig":"take 1 tablet daily","daysSupply":30}'
   ```

## API Issues

### OpenRouter API errors

**Symptoms:**
- AI selection fails
- 401/403 errors from OpenRouter

**Solutions:**

1. **Verify `OPENROUTER_API_KEY` is valid:**
   - Check `.env` file
   - Check Lambda environment variables
   - Verify key has credits at https://openrouter.ai

2. **Check API key format:**
   - Should start with `sk-or-v1-`
   - No extra spaces or quotes

3. **Test API key:**
   ```powershell
   $headers = @{
     "Authorization" = "Bearer YOUR_OPENROUTER_API_KEY"
     "Content-Type" = "application/json"
   }
   
   $body = @{
     model = "openai/gpt-4o-mini"
     messages = @(@{role="user"; content="test"})
   } | ConvertTo-Json
   
   Invoke-RestMethod -Uri "https://openrouter.ai/api/v1/chat/completions" `
     -Method POST `
     -Headers $headers `
     -Body $body
   ```

### RxNorm/FDA API errors

**Symptoms:**
- Normalization fails
- NDC lookup fails

**Solutions:**

1. **These are free/public APIs:**
   - No API keys required
   - Check your internet connection
   - Verify APIs are accessible:
     ```powershell
     # Test RxNorm
     curl "https://rxnav.nlm.nih.gov/REST/rxcui.json?name=Lisinopril"
     
     # Test FDA NDC
     curl "https://api.fda.gov/drug/ndc.json?search=product_ndc:12345-678-90"
     ```

2. **Check for rate limiting:**
   - These APIs may have rate limits
   - Implement caching (already done in the code)
   - Wait and retry if rate limited

### Normalization failures

**Symptoms:**
- Drug name not found
- "No RxCUI found" error

**Solutions:**

1. **Drug might not be in RxNorm database:**
   - Try alternative drug names
   - Check spelling
   - Use generic name instead of brand name

2. **Try with NDC code directly:**
   - If you have the NDC, use it instead of drug name
   - NDC lookup may work when name lookup fails

### No NDCs found

**Symptoms:**
- "No NDCs found" error
- Empty NDC list

**Solutions:**

1. **Drug might not have active NDCs:**
   - Check FDA NDC Directory manually
   - Drug might be discontinued

2. **Try different drug name:**
   - Use normalized name from RxNorm
   - Try generic name

3. **Check FDA API directly:**
   ```powershell
   # Replace with actual RxCUI
   curl "https://api.fda.gov/drug/ndc.json?search=rxcui:29046"
   ```

### AI selection failures

**Symptoms:**
- AI selection returns error
- Falls back to rule-based selection

**Solutions:**

1. **System automatically falls back:**
   - If AI fails, rule-based selection is used
   - This is expected behavior

2. **Check OpenRouter API:**
   - Verify API key is valid
   - Check credits/usage limits
   - See "OpenRouter API errors" above

## Frontend Issues

### Frontend not loading

**Symptoms:**
- Blank page
- 404 errors
- S3 website not accessible

**Solutions:**

1. **Verify S3 bucket has static website hosting enabled:**
   ```powershell
   aws s3api get-bucket-website --bucket YOUR-BUCKET-NAME
   ```

2. **Check bucket policy allows public read access:**
   ```powershell
   aws s3api get-bucket-policy --bucket YOUR-BUCKET-NAME
   ```

3. **Verify files were uploaded:**
   ```powershell
   aws s3 ls s3://YOUR-BUCKET-NAME
   ```

4. **Check S3 bucket website URL:**
   ```
   http://YOUR-BUCKET-NAME.s3-website-us-east-1.amazonaws.com
   ```

### Routing issues

**Symptoms:**
- `/login` returns 404
- Client-side routing not working

**Solutions:**

1. **S3 must be configured with ErrorDocument:**
   - S3 static website hosting should have `ErrorDocument: index.html`
   - This enables client-side routing

2. **Verify config.js is in build folder:**
   ```powershell
   Test-Path frontend\build\config.js
   # Should return: True
   ```

3. **Copy config.js if missing:**
   ```powershell
   Copy-Item frontend\public\config.js frontend\build\config.js
   aws s3 sync frontend/build s3://YOUR-BUCKET-NAME --delete
   ```

### CORS errors

**Symptoms:**
- CORS errors in browser console
- API requests blocked

**Solutions:**

1. **CORS is configured in API Gateway:**
   - Check SAM template has CORS enabled
   - Verify API Gateway CORS settings in AWS Console

2. **Check API URL in config.js:**
   ```javascript
   window.APP_CONFIG = {
     API_BASE_URL: 'https://YOUR-API-URL.execute-api.us-east-1.amazonaws.com/Prod'
   };
   ```

3. **Verify frontend and API are on same origin or CORS is enabled:**
   - S3 website and API Gateway are different origins
   - CORS must be enabled (already configured)

## SAM Build Fix

### The Problem

SAM was packaging TypeScript source files (`src/`) instead of compiled JavaScript files (`dist/`), causing Lambda functions to fail with:

```
Runtime.ImportModuleError: Cannot find module 'dist/handlers/auth'
```

### The Solution

The fix uses SAM's default Node.js packaging with `.samignore` to exclude source files:

1. **`backend/dist/` is tracked in git** (required for SAM deployment)
2. **`.samignore` excludes TypeScript source files** during SAM build
3. **SAM uses default Node.js packaging** (no Makefile required)

### How It Works

```
1. npm run build
   └─> Compiles TypeScript (src/*.ts → dist/*.js)

2. sam build
   └─> Packages backend/ folder
       ├─> Includes: dist/ (compiled JavaScript) ✅
       ├─> Includes: node_modules/
       ├─> Includes: package.json
       └─> Excludes: src/ (via .samignore) ✅

3. Lambda receives compiled JavaScript ✅
```

### Verification

After `sam build`, check the package contents:

```powershell
# Should include dist/
Get-ChildItem infrastructure\.aws-sam\build\AuthFunction\dist

# Should NOT include src/
Test-Path infrastructure\.aws-sam\build\AuthFunction\src
# Returns: False
```

## Windows-Specific Issues

### Path issues

**Symptoms:**
- Path separator errors
- File not found errors

**Solutions:**

1. **Use PowerShell or Git Bash:**
   - Avoid CMD if possible
   - PowerShell handles paths better

2. **Use forward slashes in scripts:**
   - PowerShell accepts both `/` and `\`
   - Use `/` for consistency

### Line ending issues

**Symptoms:**
- Script execution errors
- "command not found" errors

**Solutions:**

1. **Configure Git to use LF line endings:**
   ```powershell
   git config --global core.autocrlf false
   ```

2. **Use Git Bash for shell scripts:**
   - Git Bash handles line endings correctly
   - Or use WSL (Windows Subsystem for Linux)

## Debugging Tips

### Local Development

1. **Check backend console:**
   - Backend server shows detailed logs
   - Look for error messages

2. **Check browser console:**
   - Open DevTools (F12)
   - Check Console and Network tabs

3. **Use API responses:**
   - "Show JSON Output" button in UI
   - See full API responses

### Production

1. **Review CloudWatch logs:**
   ```powershell
   aws logs tail /aws/lambda/FUNCTION-NAME --follow
   ```

2. **Check API Gateway logs:**
   - Enable API Gateway logging
   - Review request/response logs

3. **Test endpoints directly:**
   ```powershell
   # Test login
   curl -X POST "https://YOUR-API-URL/api/login" `
     -H "Content-Type: application/json" `
     -d '{"password":"your_password"}'
   ```

## Getting Help

If you're still experiencing issues:

1. **Check documentation:**
   - [Deployment Guide](DEPLOYMENT.md)
   - [Setup Guide](../SETUP.md)
   - [Security Model](SECURITY_MODEL.md)

2. **Review logs:**
   - CloudWatch Logs for Lambda functions
   - Browser console for frontend issues
   - Backend console for local development

3. **Verify configuration:**
   - Environment variables
   - AWS credentials
   - API keys

4. **Check for updates:**
   - Ensure you have the latest code
   - Check for known issues in documentation

