import type {
  CalculateRequest,
  CalculateResponse,
  NormalizeRequest,
  NormalizeResponse,
  NDCResponse
} from './types.js';
import { getAuthToken } from './auth.js';

// Get API URL from runtime config (for production) or env variable (for development)
// This is called lazily on each request to ensure config.js has loaded
const getApiBaseUrl = (): string => {
  // Always check window first (client-side only)
  if (typeof window === 'undefined') {
    return '/api'; // SSR fallback
  }
  
  // Check for runtime config first (from config.js)
  if ((window as any).APP_CONFIG?.API_BASE_URL) {
    console.log('[API] Using config.js URL:', (window as any).APP_CONFIG.API_BASE_URL);
    return (window as any).APP_CONFIG.API_BASE_URL;
  }
  
  // Production detection: if NOT localhost, use API Gateway
  const hostname = window.location.hostname;
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.includes('localhost');
  
  if (!isLocalhost) {
    // Production: should use config.js, but fallback to relative path if not set
    console.warn('[API] Production mode detected but config.js not loaded. Using relative path.');
    console.log('[API] Hostname:', hostname);
    return '/api';
  }
  
  // Local development: use environment variable or relative path
  const devUrl = import.meta.env.VITE_API_BASE_URL || '/api';
  console.log('[API] Development mode, using:', devUrl);
  return devUrl;
};

async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Get API URL lazily on each request (config.js may not be loaded at module init)
  const apiBaseUrl = getApiBaseUrl();
  const url = `${apiBaseUrl}${endpoint}`;
  
  // Debug logging
  if (typeof window !== 'undefined') {
    console.log('[API] Request URL:', url);
    console.log('[API] Base URL:', apiBaseUrl);
    console.log('[API] Hostname:', window.location.hostname);
  }
  const token = getAuthToken();
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>)
  };
  
  // Add auth token if available
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const response = await fetch(url, {
    ...options,
    headers
  });

  // Handle unauthorized - redirect to login
  if (response.status === 401) {
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized - Please login');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export async function calculateNDC(request: CalculateRequest): Promise<CalculateResponse> {
  return fetchAPI<CalculateResponse>('/api/calculate', {
    method: 'POST',
    body: JSON.stringify(request)
  });
}

export async function normalizeDrug(request: NormalizeRequest): Promise<NormalizeResponse> {
  return fetchAPI<NormalizeResponse>('/api/normalize', {
    method: 'POST',
    body: JSON.stringify(request)
  });
}

export async function getNDCs(drugName?: string, ndc?: string, rxcui?: string): Promise<NDCResponse> {
  const params = new URLSearchParams();
  if (drugName) params.append('drugName', drugName);
  if (ndc) params.append('ndc', ndc);
  if (rxcui) params.append('rxcui', rxcui);

  return fetchAPI<NDCResponse>(`/api/ndcs?${params.toString()}`);
}

