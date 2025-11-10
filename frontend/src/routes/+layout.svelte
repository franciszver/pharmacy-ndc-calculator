<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { isAuthenticated } from '$lib/auth.js';
  import '../app.css';

  onMount(() => {
    // Protect routes - redirect to login if not authenticated (except login page)
    if (typeof window !== 'undefined' && $page.url.pathname !== '/login' && !isAuthenticated()) {
      goto('/login');
    }
  });

  // Reactive check on route changes
  $: if (typeof window !== 'undefined' && $page.url.pathname !== '/login' && !isAuthenticated()) {
    goto('/login');
  }
</script>

<slot />

