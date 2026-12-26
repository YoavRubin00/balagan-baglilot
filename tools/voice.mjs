// node tools/voice.mjs <folder with lines.json> <name>: brings recordings in: small mono files to public/voice/<name>, and src/data/voice.js
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { execFileSync } from 'node:child_process';
const [dir, name] = process.argv.slice(2), src = JSON.parse(readFileSync(join(dir, 'lines.json'), 'utf8')), out = join('public/voice', name), V = {}; mkdirSync(out, { recursive: true });
for (const l of src.lines) {
  const f = join(out, `${l.id}.mp3`); execFileSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', '-i', join(dir, l.file), '-ac', '1', '-ar', '24000', '-b:a', '48k', '-map_metadata', '-1', f]);
  const sec = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString(); if (Math.abs(sec - l.seconds) > 0.25) throw new Error(`${l.id}: ${sec} s, the list says ${l.seconds}`); V[l.id] = { file: `${name}/${l.id}.mp3`, text: l.text, sec: +sec.toFixed(2) };
}
writeFileSync('src/data/voice.js', `// Written by tools/voice.mjs from the recordings folder: id -> { file (under public/voice), text (the caption), sec }. Empty: calls are in writing.\nexport const VOICE = {\n${Object.entries(V).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}\n};\n`); console.log(Object.keys(V).length, 'lines');
