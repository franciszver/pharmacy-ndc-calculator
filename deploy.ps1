# PowerShell deployment script for Windows
# Usage: .\deploy.ps1

Write-Host "`nNDC Calculator Deployment Script" -ForegroundColor Green
Write-Host "====================================`n" -ForegroundColor Green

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

# Build backend (always rebuild to ensure latest changes)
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

# Check .env
Write-Host "Checking environment variables..." -ForegroundColor Cyan
if (Test-Path ".env") {
    $envContent = Get-Content .env -Raw
    if ($envContent -match 'OPENROUTER_API_KEY=sk-or-v1-') {
        Write-Host "SUCCESS: OpenRouter API Key configured" -ForegroundColor Green
    } else {
        Write-Host "WARNING: OpenRouter API Key may not be set correctly" -ForegroundColor Yellow
    }
    
    if ($envContent -match 'APP_PASSWORD=' -and $envContent -notmatch 'APP_PASSWORD=your_secure_password_here') {
        Write-Host "SUCCESS: App Password configured" -ForegroundColor Green
    } else {
        Write-Host "WARNING: App Password may not be set correctly" -ForegroundColor Yellow
    }
} else {
    Write-Host "WARNING: .env file not found" -ForegroundColor Yellow
}

Write-Host "`nBuilding SAM application..." -ForegroundColor Cyan
Push-Location infrastructure
sam build
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: SAM build failed!" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

Write-Host "`nSUCCESS: SAM build successful!" -ForegroundColor Green
Write-Host "`nReady to deploy!" -ForegroundColor Green
Write-Host "`nNext step: Run 'sam deploy --guided' in the infrastructure directory" -ForegroundColor Yellow
Write-Host "Or continue with automatic deployment? (y/n)" -ForegroundColor Cyan

$response = Read-Host
if ($response -eq 'y' -or $response -eq 'Y') {
    Write-Host "`nDeploying..." -ForegroundColor Cyan
    Push-Location infrastructure
    sam deploy --guided
    Pop-Location
} else {
    Write-Host "`nTo deploy manually:" -ForegroundColor Yellow
    Write-Host "  cd infrastructure" -ForegroundColor White
    Write-Host "  sam deploy --guided" -ForegroundColor White
}
