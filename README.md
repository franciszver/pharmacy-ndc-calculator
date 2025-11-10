# NDC Packaging & Quantity Calculator

> AI-powered NDC (National Drug Code) packaging and quantity calculator for pharmacy prescriptions. This tool integrates with RxNorm and FDA NDC Directory APIs to normalize drug names, retrieve valid NDCs, and intelligently select optimal packaging using OpenRouter AI.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-2.0-ff3e00)](https://kit.svelte.dev/)
[![AWS Lambda](https://img.shields.io/badge/AWS-Lambda-FF9900)](https://aws.amazon.com/lambda/)
[![License](https://img.shields.io/badge/License-Private-red)]()

## Table of Contents

- [Quick Start](#quick-start)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)
- [Deployment](#deployment)
- [Architecture](#architecture)
- [Security](#security)
- [Caching](#caching)
- [Cost Optimization](#cost-optimization)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Additional Documentation](#additional-documentation)
- [License](#license)
- [Support](#support)

## Quick Start

Get up and running in 3 steps:

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment (create .env file in project root)
cp env.example .env
# Edit .env and add your OPENROUTER_API_KEY and APP_PASSWORD

# 3. Start development servers
npm run dev:backend    # Terminal 1: Backend on http://localhost:3000
npm run dev:frontend   # Terminal 2: Frontend on http://localhost:5173
```

Then:
1. Open `http://localhost:5173` in your browser
2. Log in with the password from your `.env` file
3. Enter a drug name, SIG, and days' supply to calculate!

**Example:**
- Drug Name: `Lisinopril 10mg`
- SIG: `Take 1 tablet by mouth twice daily`
- Days' Supply: `30`
- Result: Calculates 60 tablets needed and recommends optimal NDC packages

## Features

- **Drug Normalization**: Normalize drug names to RxCUI using RxNorm API (supports both drug names and NDC codes)
- **NDC Retrieval**: Get valid, active NDCs from FDA NDC Directory API with package size information
- **Quantity Calculation**: Intelligent SIG (directions) parsing to calculate total quantity needed
  - Supports common frequency patterns (BID, TID, QID, q6h, q8h, etc.)
  - Handles various dosage units (tablets, capsules, ml, mg, etc.)
- **AI-Powered Selection**: Use OpenRouter AI (gpt-4o-mini) to intelligently select optimal NDCs when multiple options exist
  - Falls back to rule-based selection if AI is unavailable
  - Provides reasoning for each recommendation
- **Overfill/Underfill Detection**: Automatically detects and warns about quantity mismatches (>10% variance)
- **Inactive NDC Warnings**: Highlights inactive NDCs to prevent claim rejections
- **Authentication**: Password-based login with JWT token authentication (24-hour session duration)
- **Caching**: S3-based caching to reduce API calls and costs (7-day cache expiration)
- **Debug Information**: Detailed step-by-step processing information in API responses
- **Responsive UI**: Clean, accessible interface built with SvelteKit and Tailwind CSS
  - JSON output viewer for API responses
  - Real-time error handling and warnings display

## Tech Stack

- **Frontend**: SvelteKit (TypeScript) with Tailwind CSS
- **Backend**: AWS Lambda (Node.js/TypeScript)
- **Storage**: AWS S3 (static hosting + response caching)
- **AI**: OpenRouter API (gpt-4o-mini default)
- **APIs**: RxNorm (free/public), FDA NDC Directory (free/public)
- **Deployment**: AWS SAM

## Prerequisites

- Node.js 18+ and npm
- AWS CLI configured with appropriate credentials (for deployment)
- AWS SAM CLI installed (for deployment)
- OpenRouter API key (for AI-powered NDC selection)

## Setup

### 1. Clone and Install Dependencies

```bash
# Install all dependencies at once (from project root)
npm run install:all

# Or install separately:
cd frontend && npm install
cd ../backend && npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root (or copy from `env.example`):

```env
# OpenRouter API Configuration
OPENROUTER_API_KEY=your_openrouter_api_key_here
OPENROUTER_MODEL=openai/gpt-4o-mini

# Application Authentication
APP_PASSWORD=your_secure_password_here
JWT_SECRET=your_jwt_secret_here_change_in_production

# AWS Configuration (for deployment)
AWS_REGION=us-east-1
S3_BUCKET_NAME=your-s3-bucket-name
CACHE_BUCKET_NAME=your-cache-bucket-name

# API Endpoints (for local development)
API_BASE_URL=http://localhost:3000
```

**Important Notes:**
- `APP_PASSWORD`: The password users will use to log in to the application
- `JWT_SECRET`: A strong random string for signing JWT tokens (use a secure random string in production)
- `OPENROUTER_API_KEY`: Required for AI-powered NDC selection (get one at [openrouter.ai](https://openrouter.ai))
- For local development, `CACHE_BUCKET_NAME` is optional (caching will be skipped if not set)

For the frontend, create a `.env` file in the `frontend/` directory (optional for local development):

```env
VITE_API_BASE_URL=http://localhost:3000
```

### 3. Local Development

#### Start Backend Server

```bash
cd backend
npm run dev
```

The backend server will run on `http://localhost:3000` and provides:
- Local development server that mimics AWS Lambda environment
- All API endpoints available at `/api/*`
- Automatic reload on code changes
- CORS enabled for frontend development

**Available Endpoints:**
- `POST /api/login` - Login endpoint
- `POST /api/logout` - Logout endpoint
- `POST /api/calculate` - Main calculation endpoint (protected)
- `POST /api/normalize` - Drug normalization endpoint (protected)
- `GET /api/ndcs` - NDC retrieval endpoint (protected)

#### Start Frontend Development Server

In a new terminal:

```bash
cd frontend
npm run dev
```

The frontend will be available at `http://localhost:5173` (or the port Vite assigns)

**Note:** The frontend will automatically redirect to `/login` if you're not authenticated. Use the password you set in `APP_PASSWORD` to log in.

## Usage

### Web Interface

1. Open the frontend in your browser (or navigate to `/login` if not authenticated)
2. **Login**: Enter the password you configured in `APP_PASSWORD`
3. **Enter prescription information:**
   - **Drug Name** (e.g., "Lisinopril 10mg") OR **NDC Code** (e.g., "12345-678-90")
   - **SIG (Directions)** (e.g., "Take 1 tablet by mouth twice daily")
   - **Days' Supply** (e.g., 30)
4. Click **"Calculate"**

The tool will:
- Normalize the drug name to RxCUI (or look up NDC if provided)
- Retrieve available NDCs from FDA NDC Directory
- Parse the SIG to calculate total quantity needed
- Use AI to intelligently select optimal NDC packages
- Display recommendations with warnings (overfill/underfill, inactive NDCs)
- Show debug information about the processing steps
- Provide JSON output for API integration

### Supported SIG Formats

The quantity calculator supports various SIG formats:
- **Frequency patterns**: "twice daily", "BID", "TID", "QID", "q6h", "q8h", "q12h"
- **Dosage units**: tablets, capsules, ml, mg, units, doses
- **Examples:**
  - "Take 1 tablet by mouth twice daily" → 2 tablets/day
  - "Take 2 tablets every 8 hours" → 6 tablets/day
  - "Take 5 ml 3 times daily" → 15 ml/day

## API Documentation

All endpoints except `/api/login` and `/api/logout` require authentication via JWT token in the `Authorization: Bearer <token>` header.

### Base URL

- **Local Development**: `http://localhost:3000`
- **Production**: `https://your-api-gateway-url.execute-api.us-east-1.amazonaws.com/Prod`

### Authentication Flow

1. **Login** to get a JWT token
2. Include token in all subsequent requests: `Authorization: Bearer <token>`
3. Token expires after 24 hours (re-login required)

### API Endpoints

### POST /api/login

Login endpoint (public, no authentication required).

**Request:**
```json
{
  "password": "your_app_password"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "message": "Login successful"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Invalid password"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"password": "your_app_password"}'
```

### POST /api/logout

Logout endpoint (public, invalidates session token).

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Logged out"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/logout \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### POST /api/calculate

Main calculation endpoint (protected, requires authentication).

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Request:**
```json
{
  "drugName": "Lisinopril 10mg",
  "ndc": "12345-678-90",  // Optional, use drugName OR ndc
  "sig": "Take 1 tablet by mouth twice daily",
  "daysSupply": 30
}
```

**Response:**
```json
{
  "drugName": "Lisinopril 10 MG Oral Tablet",
  "rxcui": "29046",
  "quantityBreakdown": {
    "totalQuantity": 60,
    "unit": "tablets",
    "calculatedFrom": {
      "sig": "Take 1 tablet by mouth twice daily",
      "daysSupply": 30
    }
  },
  "recommendedNDCs": [
    {
      "ndc": "12345-678-90",
      "packageDescription": "100 TABLET in 1 BOTTLE",
      "packageSize": 100,
      "packageSizeUnit": "TABLET",
      "quantityNeeded": 60,
      "packagesNeeded": 1,
      "reasoning": "Best match with minimal waste",
      "warnings": []
    }
  ],
  "warnings": [],
  "debugInfo": {
    "steps": [
      {
        "step": "1",
        "message": "Normalizing drug name...",
        "timestamp": "2024-01-01T00:00:00.000Z"
      }
    ]
  }
}
```

**cURL Example:**
```bash
# First, get a token from /api/login
TOKEN="your_jwt_token_here"

curl -X POST http://localhost:3000/api/calculate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "drugName": "Lisinopril 10mg",
    "sig": "Take 1 tablet by mouth twice daily",
    "daysSupply": 30
  }'
```

### POST /api/normalize

Normalize drug name or NDC to RxCUI (protected, requires authentication).

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Request:**
```json
{
  "drugName": "Lisinopril"
}
```

OR

```json
{
  "ndc": "12345-678-90"
}
```

**Response:**
```json
{
  "drugName": "Lisinopril 10 MG Oral Tablet",
  "rxcui": "29046",
  "normalizedName": "Lisinopril 10 MG Oral Tablet"
}
```

**Error Response:**
```json
{
  "drugName": "InvalidDrug",
  "error": "No RxCUI found for drug name"
}
```

**cURL Example:**
```bash
TOKEN="your_jwt_token_here"

curl -X POST http://localhost:3000/api/normalize \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"drugName": "Lisinopril"}'
```

### GET /api/ndcs

Get NDCs for a drug (protected, requires authentication).

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `drugName`: Drug name to search (e.g., `?drugName=Lisinopril`)
- `ndc`: Specific NDC code (e.g., `?ndc=12345-678-90`)
- `rxcui`: RxCUI code (e.g., `?rxcui=29046`)

**Example Request:**
```
GET /api/ndcs?drugName=Lisinopril
```

**Response:**
```json
{
  "ndcs": [
    {
      "ndc": "12345-678-90",
      "packageDescription": "100 TABLET in 1 BOTTLE",
      "packageSize": 100,
      "packageSizeUnit": "TABLET",
      "active": true
    }
  ]
}
```

**cURL Example:**
```bash
TOKEN="your_jwt_token_here"

curl -X GET "http://localhost:3000/api/ndcs?drugName=Lisinopril" \
  -H "Authorization: Bearer $TOKEN"
```

## Project Structure

```
pharmacy-ndc-calculator/
├── backend/                    # Backend Lambda functions
│   ├── src/
│   │   ├── handlers/           # Lambda handler functions
│   │   │   ├── auth.ts         # Login/logout endpoints
│   │   │   ├── calculate.ts    # Main calculation endpoint
│   │   │   ├── calculate-simple.ts  # Simplified version (testing)
│   │   │   ├── normalize.ts    # Drug normalization endpoint
│   │   │   └── get-ndcs.ts     # NDC retrieval endpoint
│   │   ├── services/           # External API integrations
│   │   │   ├── rxnorm.ts       # RxNorm API client
│   │   │   ├── fda-ndc.ts      # FDA NDC Directory API client
│   │   │   └── ai-selector.ts  # OpenRouter AI integration
│   │   ├── utils/              # Utility functions
│   │   │   ├── auth.ts         # JWT token management
│   │   │   ├── cache.ts        # S3 caching utilities
│   │   │   ├── quantity-calc.ts # SIG parsing and quantity calculation
│   │   │   └── timeout.ts      # Request timeout handling
│   │   ├── types.ts            # TypeScript type definitions
│   │   └── local-server.ts     # Local development server
│   ├── dist/                   # Compiled JavaScript (generated)
│   ├── package.json
│   └── tsconfig.json
├── frontend/                   # Frontend SvelteKit application
│   ├── src/
│   │   ├── routes/             # SvelteKit routes
│   │   │   ├── +page.svelte    # Main calculator page
│   │   │   ├── +layout.svelte  # App layout
│   │   │   ├── +layout.ts      # Layout load function
│   │   │   └── login/
│   │   │       └── +page.svelte # Login page
│   │   ├── lib/                # Shared libraries
│   │   │   ├── api.ts          # API client functions
│   │   │   ├── auth.ts         # Authentication utilities
│   │   │   └── types.ts       # TypeScript type definitions
│   │   └── app.css             # Global styles
│   ├── build/                  # Production build (generated)
│   ├── public/
│   │   └── config.js           # Runtime configuration
│   ├── package.json
│   ├── svelte.config.js
│   ├── tailwind.config.js
│   └── vite.config.ts
├── infrastructure/             # AWS SAM infrastructure
│   ├── template.yaml           # SAM template
│   ├── samconfig.toml         # SAM configuration
│   └── deploy.sh              # Deployment script
├── .env.example                # Environment variables template
├── package.json                # Root package.json with scripts
├── README.md                   # This file
└── [other documentation files]
```

### Key Files

- **Backend Handlers**: Each handler corresponds to an API endpoint
- **Services**: External API integrations (RxNorm, FDA, OpenRouter)
- **Utils**: Reusable utility functions (auth, caching, calculations)
- **Frontend Routes**: SvelteKit file-based routing
- **Infrastructure**: AWS SAM template for deployment

## Deployment

### Prerequisites for Deployment

- AWS CLI configured with appropriate credentials
- AWS SAM CLI installed
- OpenRouter API key
- Application password (for user login)
- JWT secret (strong random string for token signing)

### 1. Build Backend

```bash
cd backend
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

### 2. Build Frontend

```bash
cd frontend
npm run build
```

This creates a production build in the `frontend/build/` directory.

### 3. Deploy Infrastructure

```bash
cd infrastructure
sam build
sam deploy --guided
```

Follow the prompts to provide:
- **Stack name**: Name for your CloudFormation stack
- **AWS region**: Region for deployment (e.g., `us-east-1`)
- **OpenRouterApiKey**: Your OpenRouter API key
- **AppPassword**: Password users will use to log in
- **JwtSecret**: Strong random string for JWT token signing (use a secure random string)
- **FrontendBucketName**: S3 bucket name for frontend hosting (must be globally unique)

**Note:** The SAM template will automatically create:
- API Gateway with CORS enabled
- Lambda functions for all endpoints
- S3 bucket for frontend hosting (with static website hosting enabled)
- S3 bucket for caching (with 7-day lifecycle policy)
- IAM roles and policies

### 4. Upload Frontend to S3

After deployment, upload the frontend build:

```bash
aws s3 sync frontend/build s3://your-bucket-name --delete
```

**Note:** Replace `your-bucket-name` with the bucket name you provided during `sam deploy`.

### 5. Configure Frontend API Endpoint

After deployment, the SAM template outputs the API Gateway URL. You need to configure the frontend to use this URL:

1. Create a `config.js` file in `frontend/public/`:
```javascript
window.APP_CONFIG = {
  API_BASE_URL: 'https://your-api-gateway-url.execute-api.us-east-1.amazonaws.com/Prod'
};
```

2. Rebuild and redeploy the frontend:
```bash
cd frontend
npm run build
aws s3 sync build s3://your-bucket-name --delete
```

Alternatively, you can use the deployment scripts provided:
- `deploy.ps1` (Windows PowerShell)
- `deploy-frontend.ps1` (Windows PowerShell, frontend only)
- `infrastructure/deploy.sh` (Linux/Mac)

### 6. Access Your Application

After deployment, access your application at:
```
http://your-bucket-name.s3-website-us-east-1.amazonaws.com
```

Or if you've configured a custom domain:
```
https://your-domain.com
```

The SAM template outputs will show both the API Gateway URL and the S3 website URL.

## Cost Optimization

This solution is designed to be cost-effective:

- **S3 Static Hosting**: Minimal cost (~$0.023/GB storage, $0.005/1000 requests)
- **Lambda**: Pay per request (~$0.20 per 1M requests)
- **API Gateway**: Pay per request (~$3.50 per 1M requests)
- **OpenRouter gpt-4o-mini**: ~$0.15 per 1M input tokens, ~$0.60 per 1M output tokens
- **Caching**: Reduces external API calls and AI usage

Estimated cost for moderate usage (1000 requests/month): < $5/month

## Architecture

```
┌─────────────┐
│   Browser   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  S3 Static  │  (Frontend - SvelteKit)
└─────────────┘
       │
       ▼
┌─────────────┐
│ API Gateway │  (REST API with CORS)
└──────┬──────┘
       │
       ├──► Lambda: Auth (login/logout)
       ├──► Lambda: Calculate (main endpoint)
       ├──► Lambda: Normalize (drug normalization)
       └──► Lambda: GetNDCs (NDC retrieval)
              │
              ├──► RxNorm API (drug normalization)
              ├──► FDA NDC Directory API (NDC lookup)
              ├──► OpenRouter API (AI selection)
              └──► S3 Cache (7-day TTL)
```

### Component Details

- **Frontend (S3 Static Hosting)**: SvelteKit SPA with client-side routing
- **API Gateway**: RESTful API with CORS enabled for all origins
- **Lambda Functions**: Serverless functions with 30s timeout, 512MB memory
- **Authentication**: JWT-based with 24-hour session duration
- **Caching**: S3-based caching for RxNorm and FDA API responses (reduces costs)
- **AI Selection**: OpenRouter API with gpt-4o-mini model (fallback to rule-based selection)

## Troubleshooting

### Backend not starting

- Check that port 3000 is not in use
- Verify `.env` file exists in project root with required variables
- Check Node.js version (should be 18+)
- Ensure all dependencies are installed: `cd backend && npm install`

### Frontend can't connect to backend

- Verify backend is running on port 3000
- Check `VITE_API_BASE_URL` in frontend `.env` (or use default `/api`)
- Check browser console for CORS errors
- Verify the backend server is accepting connections

### Authentication issues

- Verify `APP_PASSWORD` is set in `.env` file
- Check that JWT token is being sent in `Authorization` header
- Tokens expire after 24 hours - user needs to log in again
- Check browser localStorage for token: `ndc_calculator_auth_token`

### API errors

- **OpenRouter API errors**: Verify `OPENROUTER_API_KEY` is valid and has credits
- **RxNorm/FDA API errors**: These are free/public APIs - check your internet connection
- **Normalization failures**: Drug name might not be in RxNorm database
- **No NDCs found**: Drug might not have active NDCs in FDA database
- **AI selection failures**: System falls back to rule-based selection automatically

### Deployment issues

- **SAM build fails**: Ensure TypeScript is compiled (`npm run build` in backend)
- **Lambda timeout**: Check CloudWatch logs for slow API calls
- **CORS errors**: Verify API Gateway CORS configuration in SAM template
- **Frontend not loading**: Check S3 bucket static website hosting is enabled
- **API Gateway 403**: Verify IAM roles and policies are correctly configured

### Debugging

- **Local development**: Check backend console for detailed logs
- **Production**: Review CloudWatch logs for Lambda functions
- **Frontend**: Check browser console and Network tab
- **API responses**: Use the "Show JSON Output" button in the UI to see full API responses

## Security

### Authentication Model

The application uses **password-based authentication with JWT tokens**:

- Users log in with a password (configured via `APP_PASSWORD`)
- Upon successful login, a JWT token is issued (24-hour expiration)
- All protected endpoints require the token in the `Authorization: Bearer <token>` header
- Tokens are validated at the Lambda function level (application-level protection)

### Security Features

- **JWT Tokens**: Signed with a secret key (configured via `JWT_SECRET`)
- **Session Duration**: 24-hour token expiration
- **Protected Endpoints**: All calculation endpoints require authentication
- **Public Endpoints**: Only `/api/login` and `/api/logout` are public
- **CORS**: Configured for all origins (can be restricted in production)

### Security Recommendations

- Use a strong, random `JWT_SECRET` in production
- Use a strong `APP_PASSWORD` (consider using AWS Secrets Manager)
- Consider implementing API Gateway Lambda Authorizer for additional security
- Restrict CORS origins in production
- Enable CloudWatch logging and monitoring
- Regularly rotate JWT secrets

For more details, see [SECURITY_MODEL.md](./SECURITY_MODEL.md).

## Caching

The application uses **S3-based caching** to reduce API calls and costs:

- **Cache Duration**: 7 days (configurable via S3 lifecycle policy)
- **Cached Data**: RxNorm normalization results, FDA NDC lookup results
- **Cache Key**: Based on request parameters (drug name, NDC, etc.)
- **Cache Benefits**: 
  - Reduces external API calls
  - Lowers costs (fewer OpenRouter API calls)
  - Improves response times for repeated queries

**Note**: In local development, caching is optional. If `CACHE_BUCKET_NAME` is not set, caching is skipped.

## Cost Optimization

This solution is designed to be cost-effective:

- **S3 Static Hosting**: Minimal cost (~$0.023/GB storage, $0.005/1000 requests)
- **Lambda**: Pay per request (~$0.20 per 1M requests)
- **API Gateway**: Pay per request (~$3.50 per 1M requests)
- **OpenRouter gpt-4o-mini**: ~$0.15 per 1M input tokens, ~$0.60 per 1M output tokens
- **S3 Caching**: Reduces external API calls and AI usage significantly
- **Cache Lifecycle**: Automatic cleanup after 7 days (configurable)

**Estimated cost for moderate usage (1000 requests/month): < $5/month**

**Cost optimization tips:**
- Enable caching (reduces OpenRouter API calls)
- Use local development for testing (no AWS costs)
- Monitor CloudWatch metrics for unusual usage
- Consider using AWS Free Tier for initial deployment

## Known Limitations

### Current Limitations

1. **RxCUI Lookup**: Direct RxCUI-to-drug-name lookup is not fully implemented in `/api/ndcs` endpoint
2. **SIG Parsing**: Complex SIG formats may not be parsed correctly (e.g., "as needed" uses estimated frequency)
3. **Multi-pack Handling**: Currently recommends single package sizes; multi-pack combinations not optimized
4. **Special Dosage Forms**: Limited support for complex dosage forms (insulin pens, inhalers with specific unit conversions)
5. **Token Invalidation**: JWT tokens cannot be invalidated server-side without a blacklist (tokens expire naturally after 24 hours)
6. **Caching**: Cache is per-request parameter; similar but not identical requests may not hit cache

### Future Enhancements

- Enhanced SIG parsing with machine learning
- Multi-pack optimization algorithms
- Support for more complex dosage forms
- Token blacklist for immediate logout
- Cache warming strategies
- Batch processing capabilities

## License

Private - Foundation Health

## Support

For issues or questions, please contact the development team.

## Additional Documentation

All documentation is located in the `_docs/` folder:

- [Setup Guide](_docs/SETUP.md) - Detailed setup instructions and quick start
- [Deployment Guide](_docs/DEPLOYMENT.md) - Complete deployment instructions
- [Troubleshooting Guide](_docs/TROUBLESHOOTING.md) - Common issues and solutions
- [Security Model](_docs/SECURITY_MODEL.md) - Security architecture details
- [Project Planning](_docs/PROJECT_PLANNING.md) - PRD and implementation plan

### Technical Documentation

- [Windows Fix](_docs/WINDOWS_FIX.md) - Windows-specific deployment notes
- [Authentication Fix](_docs/AUTH_FIX.md) - JWT token implementation details
- [SAM Build Fix](_docs/SAM_BUILD_FIX.md) - Technical details on SAM build process
- [Before/After Fix](_docs/BEFORE_AFTER_FIX.md) - SAM build fix comparison

---

**Built with ❤️ for Foundation Health**

