<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { calculateNDC } from '$lib/api.js';
  import { isAuthenticated, clearAuthToken } from '$lib/auth.js';
  import type { CalculateRequest, CalculateResponse } from '$lib/types.js';
  import '../app.css';

  let drugName = '';
  let ndc = '';
  let sig = '';
  let daysSupply = 30;
  let loading = false;
  let result: CalculateResponse | null = null;
  let error: string | null = null;
  let showJson = false;

  onMount(() => {
    // Redirect to login if not authenticated
    if (!isAuthenticated()) {
      goto('/login');
    }
  });

  async function handleLogout() {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('ndc_calculator_auth_token')}`
        }
      });
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      clearAuthToken();
      goto('/login');
    }
  }

  async function handleSubmit() {
    if (!sig.trim() || !daysSupply) {
      error = 'Please fill in all required fields';
      return;
    }

    if (!drugName.trim() && !ndc.trim()) {
      error = 'Please provide either a drug name or NDC';
      return;
    }

    loading = true;
    error = null;
    result = null;

    try {
      const request: CalculateRequest = {
        sig: sig.trim(),
        daysSupply: Number(daysSupply),
        ...(drugName.trim() ? { drugName: drugName.trim() } : {}),
        ...(ndc.trim() ? { ndc: ndc.trim() } : {})
      };

      result = await calculateNDC(request);
    } catch (err) {
      error = err instanceof Error ? err.message : 'An error occurred';
      console.error('Calculation error:', err);
    } finally {
      loading = false;
    }
  }

  function resetForm() {
    drugName = '';
    ndc = '';
    sig = '';
    daysSupply = 30;
    result = null;
    error = null;
    showJson = false;
  }

  // Sanitize result to remove any sensitive information before displaying
  function sanitizeForDisplay(data: any): any {
    if (!data) return data;
    
    const sanitized = JSON.parse(JSON.stringify(data));
    
    // Remove any potential sensitive fields
    const sensitiveKeys = ['apiKey', 'api_key', 'password', 'token', 'secret', 'authorization', 'auth'];
    
    function removeSensitive(obj: any): any {
      if (typeof obj !== 'object' || obj === null) return obj;
      
      if (Array.isArray(obj)) {
        return obj.map(removeSensitive);
      }
      
      const cleaned: any = {};
      for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
          cleaned[key] = '[REDACTED]';
        } else {
          cleaned[key] = removeSensitive(value);
        }
      }
      return cleaned;
    }
    
    return removeSensitive(sanitized);
  }
</script>

<div class="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
  <div class="max-w-4xl mx-auto">
    <div class="bg-white shadow-lg rounded-lg overflow-hidden">
      <!-- Header -->
      <div class="bg-blue-600 px-6 py-4 flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-white">NDC Packaging & Quantity Calculator</h1>
          <p class="text-blue-100 text-sm mt-1">Calculate optimal NDC packaging for pharmacy prescriptions</p>
        </div>
        <button
          on:click={handleLogout}
          class="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-md transition-colors"
        >
          Logout
        </button>
      </div>

      <!-- Form -->
      <div class="px-6 py-6">
        <form on:submit|preventDefault={handleSubmit} class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label for="drugName" class="block text-sm font-medium text-gray-700 mb-1">
                Drug Name
              </label>
              <input
                type="text"
                id="drugName"
                bind:value={drugName}
                placeholder="e.g., Lisinopril"
                class="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label for="ndc" class="block text-sm font-medium text-gray-700 mb-1">
                NDC (optional if drug name provided)
              </label>
              <input
                type="text"
                id="ndc"
                bind:value={ndc}
                placeholder="e.g., 12345-678-90"
                class="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label for="sig" class="block text-sm font-medium text-gray-700 mb-1">
              SIG (Directions) <span class="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="sig"
              bind:value={sig}
              placeholder="e.g., Take 1 tablet by mouth twice daily"
              required
              class="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
            <p class="mt-1 text-xs text-gray-500">
              Enter the prescription directions as written
            </p>
          </div>

          <div>
            <label for="daysSupply" class="block text-sm font-medium text-gray-700 mb-1">
              Days' Supply <span class="text-red-500">*</span>
            </label>
            <input
              type="number"
              id="daysSupply"
              bind:value={daysSupply}
              min="1"
              required
              class="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div class="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              class="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? 'Calculating...' : 'Calculate'}
            </button>
            {#if result}
              <button
                type="button"
                on:click={resetForm}
                class="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
              >
                Reset
              </button>
            {/if}
          </div>
        </form>

        <!-- Error Display -->
        {#if error}
          <div class="mt-4 bg-red-50 border border-red-200 rounded-md p-4">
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

        <!-- Results -->
        {#if result}
          <div class="mt-6 space-y-4">
            <!-- Summary -->
            <div class="bg-blue-50 border border-blue-200 rounded-md p-4">
              <h2 class="text-lg font-semibold text-blue-900 mb-2">Calculation Summary</h2>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <span class="font-medium text-gray-700">Drug:</span>
                  <span class="ml-2 text-gray-900">{result.drugName}</span>
                </div>
                {#if result.rxcui}
                  <div>
                    <span class="font-medium text-gray-700">RxCUI:</span>
                    <span class="ml-2 text-gray-900">{result.rxcui}</span>
                  </div>
                {/if}
                <div>
                  <span class="font-medium text-gray-700">Total Quantity:</span>
                  <span class="ml-2 text-gray-900 font-semibold">
                    {result.quantityBreakdown.totalQuantity} {result.quantityBreakdown.unit}
                  </span>
                </div>
                <div>
                  <span class="font-medium text-gray-700">Days' Supply:</span>
                  <span class="ml-2 text-gray-900">{result.quantityBreakdown.calculatedFrom.daysSupply} days</span>
                </div>
              </div>
            </div>

            <!-- Debug Info / AI Integration Status -->
            {#if result.debugInfo && result.debugInfo.steps && result.debugInfo.steps.length > 0}
              <div class="bg-gray-50 border border-gray-200 rounded-md p-4">
                <h3 class="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                  <svg class="w-4 h-4 mr-2 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                  </svg>
                  AI Integration Status
                </h3>
                <div class="space-y-1 text-xs font-mono text-gray-700">
                  {#each result.debugInfo.steps as step}
                    <div class="flex items-start">
                      <span class="text-gray-500 mr-2 min-w-[2rem]">Step {step.step}:</span>
                      <span class="flex-1">{step.message}</span>
                    </div>
                  {/each}
                </div>
              </div>
            {/if}

            <!-- Warnings -->
            {#if result.warnings && result.warnings.length > 0}
              <div class="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                <h3 class="text-sm font-semibold text-yellow-900 mb-2">Warnings</h3>
                <ul class="list-disc list-inside space-y-1 text-sm text-yellow-800">
                  {#each result.warnings as warning}
                    <li>{warning}</li>
                  {/each}
                </ul>
              </div>
            {/if}

            <!-- Recommended NDCs -->
            {#if result.recommendedNDCs && result.recommendedNDCs.length > 0}
              <div>
                <h2 class="text-lg font-semibold text-gray-900 mb-3">Recommended NDCs</h2>
                <div class="space-y-4">
                  {#each result.recommendedNDCs as recNDC, index}
                    <div class="border border-gray-200 rounded-md p-4 {index === 0 ? 'bg-green-50 border-green-300' : ''}">
                      <div class="flex justify-between items-start mb-2">
                        <div>
                          <h3 class="font-semibold text-gray-900">NDC: {recNDC.ndc}</h3>
                          <p class="text-sm text-gray-600 mt-1">{recNDC.packageDescription}</p>
                        </div>
                        {#if index === 0}
                          <span class="bg-green-100 text-green-800 text-xs font-semibold px-2 py-1 rounded">
                            Best Match
                          </span>
                        {/if}
                      </div>

                      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                        <div>
                          <span class="text-gray-600">Package Size:</span>
                          <p class="font-medium text-gray-900">
                            {recNDC.packageSize || 'N/A'} {recNDC.packageSizeUnit || ''}
                          </p>
                        </div>
                        <div>
                          <span class="text-gray-600">Quantity Needed:</span>
                          <p class="font-medium text-gray-900">
                            {recNDC.quantityNeeded} {result.quantityBreakdown.unit}
                          </p>
                        </div>
                        <div>
                          <span class="text-gray-600">Packages Needed:</span>
                          <p class="font-medium text-gray-900">{recNDC.packagesNeeded}</p>
                        </div>
                        <div>
                          <span class="text-gray-600">Total Quantity:</span>
                          <p class="font-medium text-gray-900">
                            {recNDC.packageSize ? (recNDC.packageSize * recNDC.packagesNeeded) : 'N/A'} {recNDC.packageSizeUnit || ''}
                          </p>
                        </div>
                      </div>

                      {#if recNDC.reasoning}
                        <div class="mt-3 pt-3 border-t border-gray-200">
                          <p class="text-xs text-gray-600">
                            <span class="font-medium">Reasoning:</span> {recNDC.reasoning}
                          </p>
                        </div>
                      {/if}

                      {#if recNDC.warnings && recNDC.warnings.length > 0}
                        <div class="mt-3 pt-3 border-t border-gray-200">
                          <ul class="list-disc list-inside space-y-1 text-xs text-yellow-700">
                            {#each recNDC.warnings as warning}
                              <li>{warning}</li>
                            {/each}
                          </ul>
                        </div>
                      {/if}
                    </div>
                  {/each}
                </div>
              </div>
            {:else}
              <div class="bg-gray-50 border border-gray-200 rounded-md p-4 text-center">
                <p class="text-gray-600">No recommended NDCs found</p>
              </div>
            {/if}

            <!-- JSON Output -->
            <div class="mt-6">
              <button
                type="button"
                on:click={() => showJson = !showJson}
                class="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                {showJson ? 'Hide' : 'Show'} JSON Output
              </button>
              {#if showJson}
                <pre class="mt-2 bg-gray-900 text-gray-100 p-4 rounded-md overflow-x-auto text-xs">
{JSON.stringify(sanitizeForDisplay(result), null, 2)}
                </pre>
              {/if}
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

