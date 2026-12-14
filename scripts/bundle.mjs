import { build } from 'esbuild';

await build({
  entryPoints: ['src/server.mjs'],
  outfile: 'dist-server/server.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
