<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { getAuthToken, setAuthToken } from '$lib/auth.js';

  let password = '';
  let error = '';
  let loading = false;

  // Get API URL (same logic as api.ts)
  function getApiBaseUrl(): string {
    if (typeof window === 'undefined') {
      return '/api';
    }
    
    // Check for runtime config first (from config.js)
    if ((window as any).APP_CONFIG?.API_BASE_URL) {
      return (window as any).APP_CONFIG.API_BASE_URL;
    }
    
    // Production detection: if NOT localhost, use API Gateway
    const hostname = window.location.hostname;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.includes('localhost');
    
    if (!isLocalhost) {
      // Production: should use config.js, but fallback to relative path if not set
      console.warn('[Login] Production mode detected but config.js not loaded. Using relative path.');
      return '/api';
    }
    
    // Local development: use relative path
    return '/api';
  }

  onMount(() => {
    // If already logged in, redirect to main page
    if (getAuthToken()) {
      goto('/');
    }
  });

  async function handleLogin() {
    if (!password.trim()) {
      error = 'Please enter a password';
      return;
    }

    loading = true;
    error = '';

    try {
      const apiBaseUrl = getApiBaseUrl();
      const url = `${apiBaseUrl}/api/login`;
      console.log('[Login] Using API URL:', url);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setAuthToken(data.token);
        goto('/');
      } else {
        error = data.error || 'Invalid password';
        password = '';
      }
    } catch (err) {
      error = 'Failed to connect to server. Please try again.';
      console.error('Login error:', err);
    } finally {
      loading = false;
    }
  }

  function handleKeyPress(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      handleLogin();
    }
  }
</script>

<div class="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
  <div class="max-w-md w-full space-y-8">
    <div>
      <h2 class="mt-6 text-center text-3xl font-extrabold text-gray-900">
        NDC Calculator
      </h2>
      <p class="mt-2 text-center text-sm text-gray-600">
        Enter password to access
      </p>
    </div>
    <form class="mt-8 space-y-6" on:submit|preventDefault={handleLogin}>
      <div class="rounded-md shadow-sm -space-y-px">
        <div>
          <label for="password" class="sr-only">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            required
            bind:value={password}
            on:keypress={handleKeyPress}
            class="appearance-none rounded-md relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
            placeholder="Password"
            autocomplete="current-password"
          />
        </div>
      </div>

      {#if error}
        <div class="rounded-md bg-red-50 p-4">
          <div class="flex">
            <div class="flex-shrink-0">
              <svg class="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
              </svg>
            </div>
            <div class="ml-3">
              <p class="text-sm text-red-800">{error}</p>
            </div>
          </div>
        </div>
      {/if}

      <div>
        <button
          type="submit"
          disabled={loading}
          class="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Logging in...' : 'Login'}
        </button>
      </div>
    </form>
  </div>
</div>

