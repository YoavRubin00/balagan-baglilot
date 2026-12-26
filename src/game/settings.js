// The player's own settings (accessibility first), kept on this device only.
const KEY = 'balagan.settings', reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, contrast = globalThis.matchMedia?.('(prefers-contrast: more)').matches ?? false;
export const DEFAULTS = { calm: reduce || !!globalThis.matchMedia?.('(pointer: fine)').matches, big: false, contrast, captions: false, assist: 'auto', autorun: false, funny: false };
let S = { ...DEFAULTS }; try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* private mode */ }
const subs = new Set();
const apply = () => { const c = document.documentElement.classList; c.toggle('set-calm', !!S.calm); c.toggle('set-big', !!S.big); c.toggle('set-contrast', !!S.contrast); c.toggle('set-captions', !!S.captions); document.getElementById('bubbles')?.classList.toggle('big', !!S.big); };
export const settings = {
  get(k) { return S[k]; }, all: () => ({ ...S }),
  set(k, v) { S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } apply(); for (const f of subs) f(k, v); },
  on(f) { subs.add(f); return () => subs.delete(f); }, apply,
};
