import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const dependencies = ['@lezer/markdown', '@lezer/common', '@lezer/highlight'];
const notices = await Promise.all(dependencies.map(async name => {
  const license = await readFile(new URL(`./node_modules/${name}/LICENSE`, import.meta.url), 'utf8');
  return `${name}\n${license.trim()}`;
}));

await build({
  entryPoints: ['src/main.js'],
  outfile: 'main.js',
  bundle: true,
  external: ['obsidian'],
  format: 'cjs',
  target: 'es2022',
  banner: { js: `/*!\n${notices.join('\n\n')}\n*/` },
});
