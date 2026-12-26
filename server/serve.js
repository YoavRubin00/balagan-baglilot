// One small server function: the players' line, and a word about how many are here.
import { createServer } from 'node:http';
import WebSocket from 'ws';
import { attach } from './sockets.js';
export function serve() {
  const server = createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: 1, here: hall.count })); });
  const hall = attach(new WebSocket.Server({ server, maxPayload: 1024 }), { place: process.env.VERCEL_REGION || 'local' }); return server;
}
