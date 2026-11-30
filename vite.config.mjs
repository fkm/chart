import { createRequire } from 'node:module';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url);

export default defineConfig({
	resolve: {
		alias: { events: require.resolve('events/') },
	},
	build: {
		emptyOutDir: false,
		minify: false,
		lib: {
			entry: 'lib/index.js',
			formats: ['es'],
			fileName: () => 'bundle.mjs',
		},
	},
});
