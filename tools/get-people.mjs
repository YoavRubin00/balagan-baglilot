// The characters and their animations are Mixamo files. They are not stored here:
// this fetches them from the open source project the game started from.
import { mkdir, writeFile } from 'node:fs/promises';
const FROM = 'https://raw.githubusercontent.com/StarKnightt/ocean-drive/bc9b2607d3c69a160727c980fe99fbeb1eaeb3d8/public/models/people/';
const TO = new URL('../public/models/people/', import.meta.url);
await mkdir(TO, { recursive: true });
for (const name of ["bryce", "bryce-512", "clips", "elizabeth", "elizabeth-512", "lewis", "lewis-512", "megan", "megan-512", "skate", "sophie", "sophie-512"]) {
  const r = await fetch(FROM + name + '.glb');
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  await writeFile(new URL(name + '.glb', TO), Buffer.from(await r.arrayBuffer()));
  console.log('ok', name);
}
