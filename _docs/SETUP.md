# Setup Instructions

Complete guide for setting up the NDC Calculator for local development.

## Quick Start (3 Steps)

If you just want to get running quickly:

```bash
# 1. Install dependencies
npm run install:all

# 2. Add your OpenRouter API key
cp env.example .env
# Edit .env and add: OPENROUTER_API_KEY=sk-or-v1-your-actual-key-here

# 3. Start development servers
npm run dev:backend    # Terminal 1: Backend on http://localhost:3000
npm run dev:frontend   # Terminal 2: Frontend on http://localhost:5173
```

Then open `http://localhost:5173` and log in with the password from your `.env` file.

**Get your OpenRouter API key at:** https://openrouter.ai/keys

---

## Detailed Setup

### Step 1: Install Dependencies

Run from the project root:

```bash
npm run install:all
```

Or install separately:

```bash
# Frontend
cd frontend
npm install
cd ..

# Backend
cd backend
npm install
cd ..
```

## Step 2: Configure Environment Variables

### Backend Configuration

Create a `.env` file in the project root (copy from `env.example`):

```bash
cp env.example .env
```

Then edit `.env` and add your **OpenRouter API Key**:

```env
OPENROUTER_API_KEY=your_actual_openrouter_api_key_here
OPENROUTER_MODEL=openai/gpt-4o-mini

# AWS Configuration (for deployment, optional for local dev)
AWS_REGION=us-east-1
S3_BUCKET_NAME=your-s3-bucket-name
CACHE_BUCKET_NAME=your-cache-bucket-name

# API Endpoints (for local development)
API_BASE_URL=http://localhost:3000
```

**⚠️ IMPORTANT:** Replace `your_actual_openrouter_api_key_here` with your real OpenRouter API key.

### Frontend Configuration

Create a `.env` file in the `frontend/` directory (copy from `frontend/env.example`):

```bash
cd frontend
cp env.example .env
```

Edit `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:3000
```

**Note:** For local development, this should point to your local backend server (port 3000). After deployment, update this to your API Gateway URL.

## Step 3: Start Local Development

### Terminal 1 - Backend Server

```bash
npm run dev:backend
```

Or:

```bash
cd backend
npm run dev
```

The backend will start on `http://localhost:3000`

### Terminal 2 - Frontend Server

```bash
npm run dev:frontend
```

Or:

```bash
cd frontend
npm run dev
```

The frontend will start on `http://localhost:5173` (or another port if 5173 is busy)

## Step 4: Test the Application

1. Open your browser to the frontend URL (usually `http://localhost:5173`)
2. Try a test calculation:
   - Drug Name: `Lisinopril`
   - SIG: `Take 1 tablet by mouth twice daily`
   - Days' Supply: `30`
3. Click "Calculate"

## Step 5: Deploy to AWS (When Ready)

For detailed deployment instructions, see the [Deployment Guide](DEPLOYMENT.md).

**Quick deploy:**
```powershell
.\deploy.ps1
```

**Prerequisites:**
- AWS CLI configured with credentials
- AWS SAM CLI installed
- OpenRouter API key
- Application password (for user login)
- JWT secret (strong random string)

## Troubleshooting

### Backend won't start
- Check that port 3000 is not in use
- Verify `.env` file exists in project root with `OPENROUTER_API_KEY`
- Check Node.js version: `node --version` (should be 18+)

### Frontend can't connect to backend
- Verify backend is running on port 3000
- Check `frontend/.env` has `VITE_API_BASE_URL=http://localhost:3000`
- Check browser console for errors

### API errors
- Verify OpenRouter API key is correct
- Check backend console for error messages
- RxNorm and FDA APIs are free/public, so they should work without keys

## What You Need to Provide

1. **OpenRouter API Key** - Required for AI-powered NDC selection
   - Get one at: https://openrouter.ai/
   - Add to root `.env` file

2. **AWS Credentials** - Required for deployment only
   - Configure AWS CLI: `aws configure`
   - Or use environment variables/IAM roles

3. **S3 Bucket Name** - Required for deployment
   - Must be globally unique
   - Will be used for frontend hosting

That's it! The RxNorm and FDA APIs are free/public, so no keys needed for those.

