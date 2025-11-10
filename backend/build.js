#!/usr/bin/env node

/**
 * SAM Build Script for Lambda Functions
 * This script is called by SAM during the build process
 * It copies the compiled dist/ folder and installs production dependencies
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get the artifacts directory from environment variable
const artifactsDir = process.env.ARTIFACTS_DIR;

if (!artifactsDir) {
  console.error('ERROR: ARTIFACTS_DIR environment variable not set');
  process.exit(1);
}

console.log('Building Lambda function...');
console.log('Artifacts directory:', artifactsDir);

// Function to copy directory recursively
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

try {
  // Copy dist/ folder
  console.log('Copying dist/ folder...');
  const distSrc = path.join(__dirname, 'dist');
  const distDest = path.join(artifactsDir, 'dist');
  
  if (!fs.existsSync(distSrc)) {
    console.error('ERROR: dist/ folder not found. Run npm run build first.');
    process.exit(1);
  }
  
  copyDir(distSrc, distDest);
  console.log('✓ Copied dist/');

  // Copy package.json
  console.log('Copying package.json...');
  fs.copyFileSync(
    path.join(__dirname, 'package.json'),
    path.join(artifactsDir, 'package.json')
  );
  console.log('✓ Copied package.json');

  // Copy package-lock.json
  console.log('Copying package-lock.json...');
  fs.copyFileSync(
    path.join(__dirname, 'package-lock.json'),
    path.join(artifactsDir, 'package-lock.json')
  );
  console.log('✓ Copied package-lock.json');

  // Install production dependencies
  console.log('Installing production dependencies...');
  execSync('npm install --production --no-optional', {
    cwd: artifactsDir,
    stdio: 'inherit'
  });
  console.log('✓ Installed dependencies');

  console.log('Build completed successfully!');
} catch (error) {
  console.error('ERROR during build:', error.message);
  process.exit(1);
}
