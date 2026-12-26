// node src/shop/build.mjs builds only the local editor, independently of game startup.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modules = process.env.GAME_NM ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'node_modules');
const esbuild = createRequire(join(modules, '../x.js'))('esbuild');

export async function buildShopPage({ dev = false } = {}) {
  const result = await esbuild.build({
    entryPoints: [join(here, 'editor.js')], bundle: true, format: 'esm', target: 'es2022',
    minify: !dev, sourcemap: dev ? 'inline' : false, write: false, nodePaths: [modules],
    legalComments: 'none', charset: 'utf8',
  });
  const js = result.outputFiles[0].contents;
  const hash = createHash('sha256').update(js).digest('hex').slice(0,10);
  const out = join(here, '../../public/a/shop');
  const read = f => readFileSync(join(here, f), 'utf8');
  const html = read('editor.html').replace('/*STYLE*/', () => read('editor.css'))
    .replace('src="./editor.js"', 'src="/a/shop/editor-' + hash + '.js"');
  mkdirSync(out, { recursive: true });
  const asset = 'editor-' + hash + '.js';
  writeFileSync(join(out, asset), js);
  writeFileSync(join(out, 'index.html'), html);
  for (const f of readdirSync(out)) {
    if (/^editor-[a-f0-9]{10}\.js$/.test(f) && f !== asset) unlinkSync(join(out,f));
  }
  return { kb: Math.round(js.length / 1024), hash };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(await buildShopPage({ dev: process.argv.includes('--dev') }));
