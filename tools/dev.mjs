// node tools/dev.mjs [port]: the page, the assets and the multiplayer server on one local port, like production
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { join, extname, dirname, normalize } from 'node:path'; import { fileURLToPath } from 'node:url'; import WebSocket from 'ws'; import { attach } from '../server/sockets.js';
const PUB = join(dirname(fileURLToPath(import.meta.url)), '../public'), port = +process.argv[2] || 5190;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (q, s) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('\\') || p.endsWith('/')) p += 'index.html';
  const f = join(PUB, p); if (!f.startsWith(PUB)) return s.writeHead(403).end();
  try { const b = await readFile(f); s.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store', 'content-length': (await stat(f)).size }); s.end(b); } catch { s.writeHead(404).end('404'); }
});
attach(new WebSocket.Server({ server, maxPayload: 1024 }), { place: 'local' });
server.listen(port, '0.0.0.0', () => console.log('http://localhost:' + port));
