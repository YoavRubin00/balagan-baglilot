import { resolve } from 'node:path';
import { buildShopPage } from '../src/shop/build.mjs';
// node tools/build.mjs [--dev]  →  public/index.html + public/a/game-<hash>.js
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), NM = process.env.GAME_NM ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules');
const esbuild = createRequire(NM + '/../x.js')('esbuild');
export async function build({ dev = false } = {}) {
  const r = await esbuild.build({ entryPoints: [join(ROOT, 'src/main.js')], bundle: true, format: 'esm', target: 'es2022', minify: !dev, sourcemap: dev ? 'inline' : false, write: false, nodePaths: [NM], legalComments: 'none', logLevel: 'warning', charset: 'utf8' });
  const js = Buffer.from(r.outputFiles[0].contents), hash = createHash('sha256').update(js).digest('hex').slice(0, 10), out = join(ROOT, 'public/a');
  mkdirSync(out, { recursive: true }); for (const f of readdirSync(out)) if (/^game-.*\.js$/.test(f)) rmSync(join(out, f));
  writeFileSync(join(out, `game-${hash}.js`), js);
  let html = readFileSync(join(ROOT, 'src/index.source.html'), 'utf8'); const tag = /<script type="module" src="[^"]*main\.js"><\/script>/;
  if (!tag.test(html)) throw new Error('main script tag not found');
  html = html.replace(tag, `<script type="module" src="a/game-${hash}.js"></script>`); writeFileSync(join(ROOT, 'public/index.html'), html);
  await buildShopPage({ dev });
  return { kb: Math.round(js.length / 1024), hash };
}
if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) console.log(await build({ dev: process.argv.includes('--dev') }));
