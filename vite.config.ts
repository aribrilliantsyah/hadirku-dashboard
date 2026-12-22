import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	// API_PROXY is the Hadirku API used by `pnpm dev` (default: local server).
	const env = loadEnv(mode, process.cwd(), '');
	return {
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// Single-page app: any static host serves 200.html for unknown paths.
				adapter: adapter({ fallback: '200.html' })
			})
		],
		server: {
			proxy: {
				'/api': env.API_PROXY ?? 'http://127.0.0.1:8080'
			}
		}
	};
});
