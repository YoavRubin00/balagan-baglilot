// What a foot lands on, for the footsteps: 'pavement' or 'grass'.
import { groundKind, PAVE, ASP } from '../world/layout.js';
export function surfaceAt(x, z) { const k = groundKind(x, z); return k === PAVE || k === ASP ? 'pavement' : 'grass'; }
