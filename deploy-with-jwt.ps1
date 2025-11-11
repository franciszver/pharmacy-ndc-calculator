# PowerShell deployment script with JWT authentication fix
# Usage: .\deploy-with-jwt.ps1

Write-Host "`nNDC Calculator Deployment Script (JWT Auth Fix)" -ForegroundColor Green
Write-Host "================================================`n" -ForegroundColor Green

# Check prerequisites
Write-Host "Checking prerequisites..." -ForegroundColor Cyan
$awsInstalled = Get-Command aws -ErrorAction SilentlyContinue
$samInstalled = Get-Command sam -ErrorAction SilentlyContinue

if (-not $awsInstalled) {
    Write-Host "ERROR: AWS CLI not found. Please install from https://aws.amazon.com/cli/" -ForegroundColor Red
    exit 1
}

if (-not $samInstalled) {
    Write-Host "ERROR: AWS SAM CLI not found. Please install from https://docs.aws.amazon.com/serverless-application-model/" -ForegroundColor Red
    exit 1
}

Write-Host "SUCCESS: AWS CLI found" -ForegroundColor Green
Write-Host "SUCCESS: AWS SAM CLI found`n" -ForegroundColor Green

# Check if .env exists
if (-not (Test-Path ".env")) {
    Write-Host "WARNING: .env file not found. Creating from template..." -ForegroundColor Yellow
    if (Test-Path "env.example") {
        Copy-Item "env.example" ".env"
        Write-Host "Created .env from env.example. Please edit it with your values." -ForegroundColor Yellow
        Write-Host "Press Enter to continue after editing .env..." -ForegroundColor Cyan
        Read-Host
    }
}

# Read environment variables
if (Test-Path ".env") {
    Write-Host "Reading .env file..." -ForegroundColor Cyan
    $envVars = @{}
    Get-Content ".env" | ForEach-Object {
        if ($_ -match '^([^=]+)=(.*)$') {
            $envVars[$matches[1]] = $matches[2]
        }
    }
    
    # Check for required variables
    $required = @('OPENROUTER_API_KEY', 'APP_PASSWORD')
    $missing = @()
    foreach ($var in $required) {
        if (-not $envVars.ContainsKey($var) -or $envVars[$var] -eq '') {
            $missing += $var
        }
    }
    
    if ($missing.Count -gt 0) {
        Write-Host "ERROR: Missing required environment variables in .env:" -ForegroundColor Red
        $missing | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
        exit 1
    }
    
    # Generate JWT secret if not present
    if (-not $envVars.ContainsKey('JWT_SECRET') -or $envVars['JWT_SECRET'] -eq '') {
        Write-Host "Generating JWT secret..." -ForegroundColor Yellow
        $jwtSecret = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 64 | ForEach-Object {[char]$_})
        Add-Content ".env" "`nJWT_SECRET=$jwtSecret"
        $envVars['JWT_SECRET'] = $jwtSecret
        Write-Host "Generated and saved JWT secret to .env" -ForegroundColor Green
    }
    
    Write-Host "SUCCESS: Environment variables loaded" -ForegroundColor Green
} else {
    Write-Host "ERROR: .env file not found" -ForegroundColor Red
    exit 1
}

# Install backend dependencies
Write-Host "`nInstalling backend dependencies..." -ForegroundColor Cyan
Push-Location backend
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Backend npm install failed!" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location
Write-Host "SUCCESS: Backend dependencies installed" -ForegroundColor Green

# Build backend
Write-Host "Building backend..." -ForegroundColor Cyan
Push-Location backend
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Backend build failed!" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location
Write-Host "SUCCESS: Backend built" -ForegroundColor Green

# Build frontend
Write-Host "Building frontend..." -ForegroundColor Cyan
Push-Location frontend
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Frontend build failed!" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location
Write-Host "SUCCESS: Frontend built`n" -ForegroundColor Green

# Build SAM
Write-Host "Building SAM application..." -ForegroundColor Cyan
Push-Location infrastructure
sam build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: SAM build failed!" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location
Write-Host "SUCCESS: SAM build successful!" -ForegroundColor Green

# Deploy
Write-Host "`nReady to deploy with JWT authentication!" -ForegroundColor Green
Write-Host "`nDeployment will use the following from .env:" -ForegroundColor Cyan
Write-Host "  - OpenRouter API Key: $($envVars['OPENROUTER_API_KEY'].Substring(0, 20))..." -ForegroundColor White
Write-Host "  - App Password: ********" -ForegroundColor White
Write-Host "  - JWT Secret: $($envVars['JWT_SECRET'].Substring(0, 20))..." -ForegroundColor White

Write-Host "`nContinue with deployment? (y/n)" -ForegroundColor Cyan
$response = Read-Host

if ($response -eq 'y' -or $response -eq 'Y') {
    Write-Host "`nDeploying..." -ForegroundColor Cyan
    Push-Location infrastructure
    
    # Build parameter overrides
    $paramOverrides = "OpenRouterApiKey=`"$($envVars['OPENROUTER_API_KEY'])`" "
    $paramOverrides += "AppPassword=`"$($envVars['APP_PASSWORD'])`" "
    $paramOverrides += "JwtSecret=`"$($envVars['JWT_SECRET'])`" "
    $paramOverrides += "FrontendBucketName=`"ndc-calculator`""
    
    Write-Host "Deploying with parameters..." -ForegroundColor Cyan
    sam deploy --parameter-overrides $paramOverrides
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "`nSUCCESS: Backend deployed!" -ForegroundColor Green
        
        # Get API URL
        $apiUrl = aws cloudformation describe-stacks --stack-name ndc-calculator --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text
        Write-Host "`nAPI URL: $apiUrl" -ForegroundColor Cyan
        
        # Update frontend config
        Write-Host "`nUpdating frontend config..." -ForegroundColor Cyan
        $configContent = @"
// Runtime configuration for API endpoint
// This file is loaded at runtime, so we can update it after deployment
window.APP_CONFIG = {
  API_BASE_URL: '$apiUrl'
};

"@
        Set-Content "../frontend/build/config.js" $configContent
        
        # Deploy frontend
        Write-Host "Deploying frontend to S3..." -ForegroundColor Cyan
        aws s3 sync ../frontend/build s3://ndc-calculator --delete
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "`nSUCCESS: Frontend deployed!" -ForegroundColor Green
            Write-Host "`nDeployment complete!" -ForegroundColor Green
            Write-Host "`nYour application is available at:" -ForegroundColor Cyan
            Write-Host "  Frontend: http://ndc-calculator.s3-website-us-east-1.amazonaws.com" -ForegroundColor White
            Write-Host "  API: $apiUrl" -ForegroundColor White
            Write-Host "`nTest your login with password: $($envVars['APP_PASSWORD'])" -ForegroundColor Yellow
        } else {
            Write-Host "ERROR: Frontend deployment failed!" -ForegroundColor Red
        }
    } else {
        Write-Host "ERROR: Backend deployment failed!" -ForegroundColor Red
    }
    
    Pop-Location
} else {
    Write-Host "`nDeployment cancelled." -ForegroundColor Yellow
    Write-Host "`nTo deploy manually:" -ForegroundColor Yellow
    Write-Host "  cd infrastructure" -ForegroundColor White
    Write-Host "  sam deploy --parameter-overrides OpenRouterApiKey=`"..`" AppPassword=`"..`" JwtSecret=`"..`" FrontendBucketName=`"ndc-calculator`"" -ForegroundColor White
}

Write-Host "`nDone!" -ForegroundColor Green




