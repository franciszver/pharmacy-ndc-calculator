# PowerShell script to deploy frontend to S3
# Usage: .\deploy-frontend.ps1

param(
    [Parameter(Mandatory=$false)]
    [string]$BucketName = "ndc-calculator"
)

Write-Host "`nFrontend Deployment Script" -ForegroundColor Green
Write-Host "====================================`n" -ForegroundColor Green

# Check if AWS CLI is installed
$awsInstalled = Get-Command aws -ErrorAction SilentlyContinue
if (-not $awsInstalled) {
    Write-Host "ERROR: AWS CLI not found. Please install from https://aws.amazon.com/cli/" -ForegroundColor Red
    exit 1
}

# Check if build folder exists
if (-not (Test-Path "frontend\build")) {
    Write-Host "ERROR: Frontend build folder not found. Run 'npm run build' in frontend/ first." -ForegroundColor Red
    exit 1
}

# Copy config.js to build folder
Write-Host "Copying config.js to build folder..." -ForegroundColor Cyan
Copy-Item "frontend\public\config.js" "frontend\build\config.js" -Force
Write-Host "SUCCESS: Config copied" -ForegroundColor Green

# Upload to S3
Write-Host "`nUploading frontend to S3 bucket: $BucketName" -ForegroundColor Cyan
aws s3 sync frontend\build s3://$BucketName --delete --cache-control "public, max-age=0, must-revalidate"

if ($LASTEXITCODE -eq 0) {
    Write-Host "`nSUCCESS: Frontend deployed!" -ForegroundColor Green
    Write-Host "`nWebsite URL: http://$BucketName.s3-website-us-east-1.amazonaws.com" -ForegroundColor Yellow
    Write-Host "Login URL: http://$BucketName.s3-website-us-east-1.amazonaws.com/login" -ForegroundColor Yellow
} else {
    Write-Host "`nERROR: Frontend deployment failed!" -ForegroundColor Red
    exit 1
}




