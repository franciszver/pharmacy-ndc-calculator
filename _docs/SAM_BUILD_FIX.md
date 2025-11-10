# SAM Build Fix - TypeScript Compilation Issue

## Problem Identified

SAM was packaging the TypeScript source files (`src/`) instead of the compiled JavaScript files (`dist/`), causing Lambda functions to fail with:

```
Runtime.ImportModuleError: Error: Cannot find module 'dist/handlers/auth'
```

## Root Cause

1. The backend uses TypeScript and compiles to `dist/` folder
2. SAM's default build process was packaging the entire `backend/` directory
3. The `dist/` folder was being excluded or not properly included in the Lambda deployment package
4. Lambda runtime was looking for `dist/handlers/auth.handler` but only found TypeScript source files

## Solution Implemented

### 1. Created `backend/Makefile`

Added a Makefile that tells SAM exactly how to build each Lambda function:

- Copies the compiled `dist/` folder to the Lambda artifact directory
- Copies `package.json` and `package-lock.json`
- Runs `npm install --production` to install only runtime dependencies

### 2. Updated `infrastructure/template.yaml`

Added `Metadata` section to each Lambda function:

```yaml
Metadata:
  BuildMethod: makefile
```

This tells SAM to use the Makefile instead of the default Node.js build process.

### 3. Created `backend/.samignore`

Added a `.samignore` file to explicitly exclude TypeScript source files:

```
src/
tsconfig.json
*.ts
!*.d.ts
```

## How It Works Now

1. Developer runs `npm run build` in `backend/` to compile TypeScript → JavaScript
2. SAM build process:
   - Detects `BuildMethod: makefile` in template
   - Runs `make build-<FunctionName>` for each function
   - Makefile copies `dist/` folder and installs production dependencies
   - Creates Lambda deployment package with compiled JavaScript
3. Lambda runtime finds `dist/handlers/auth.js` and executes successfully

## Deployment Steps

```powershell
# 1. Build backend (compile TypeScript)
cd backend
npm run build
cd ..

# 2. Build and deploy with SAM
cd infrastructure
sam build
sam deploy --guided
```

## Verification

After deployment, check CloudWatch Logs. You should see:
- ✅ No "Cannot find module" errors
- ✅ Lambda functions execute successfully
- ✅ API endpoints respond correctly

## Files Modified

1. `backend/Makefile` (new)
2. `backend/.samignore` (new)
3. `infrastructure/template.yaml` (updated - added Metadata sections)

## Alternative Approaches Considered

1. **Change CodeUri to `../backend/dist`** - Would work but requires copying `node_modules` to `dist/`
2. **Use esbuild** - Would require changing build process and bundling all dependencies
3. **Use `.npmignore`** - Already existed but SAM doesn't respect it by default

The Makefile approach is the cleanest and most maintainable solution.

