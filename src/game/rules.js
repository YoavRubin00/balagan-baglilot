// The two switches that make this a game of its genre or a tamer one. Off: people who are hit get up again (kill), and
// cars never touch anyone (over). The defaults are in server/rules.js; the server a player joins has the last word, and the
// address can only turn them off (?kill=0, ?over=0), except on the developer's own machine (?over=1).
// Whatever they say: no blood, no children, and the inspectors never drive into people.
import { DEFAULTS } from '../../server/rules.js';
export const RULES = { ...DEFAULTS };
const asked = {};
export function readRules(params) { const own = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); for (const k of ['kill', 'over']) { const v = params.get(k); if (v === '0') asked[k] = RULES[k] = false; else if (v === '1' && own) RULES[k] = true; } return RULES; }
export function serverRules(m) { for (const k of ['kill', 'over']) RULES[k] = !!m[k] && asked[k] !== false; }
