#!/bin/bash

# Build backend
echo "Building backend..."
cd ../backend
npm install
npm run build

# Build frontend
echo "Building frontend..."
cd ../frontend
npm install
npm run build

# Deploy infrastructure
echo "Deploying infrastructure..."
cd ../infrastructure
sam build
sam deploy --guided

# Upload frontend to S3
echo "Uploading frontend to S3..."
# Note: Update bucket name after deployment
# aws s3 sync ../frontend/build s3://your-bucket-name --delete

echo "Deployment complete!"

