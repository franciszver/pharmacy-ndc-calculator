import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      fallback: 'index.html'
    }),
    paths: {
      relative: false
    },
    prerender: {
      handleHttpError: ({ path, message }) => {
        // Ignore missing favicon
        if (path === '/favicon.png') {
          return;
        }
        throw new Error(message);
      }
    }
  }
};

export default config;

