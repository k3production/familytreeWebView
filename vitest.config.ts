import path from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [svelte()],
	resolve: {
		conditions: ['browser'],
		alias: {
			'$app/env/private': path.resolve(import.meta.dirname, 'src/test-mocks/app-env-private.ts'),
			'$app/env': path.resolve(import.meta.dirname, 'src/test-mocks/app-env.ts'),
			'$app/forms': path.resolve(import.meta.dirname, 'src/test-mocks/app-forms.ts'),
			'$app/paths': path.resolve(import.meta.dirname, 'src/test-mocks/app-paths.ts'),
			'$app/state': path.resolve(import.meta.dirname, 'src/test-mocks/app-state.ts')
		}
	},
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./src/test-setup.ts'],
		include: ['src/**/*.test.ts']
	}
});
