// The car radio: the station's name for a few seconds after each change (Q, or the radio button on a phone).
const CSS = `
#radio-card { position: fixed; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 26px); transform: translate(-50%, -8px); z-index: 4; pointer-events: none; opacity: 0; transition: opacity 0.25s, transform 0.25s;
  direction: rtl; text-align: center; color: #fff; padding: 9px 24px 11px; border-radius: 12px; background: rgba(12, 14, 20, 0.66); white-space: nowrap; }
#radio-card.show { opacity: 1; transform: translate(-50%, 0); }
#radio-card .band { font: 700 14px/1.2 "Heebo Text", Arial, sans-serif; color: #ffd21f; }
#radio-card .name { margin-top: 2px; font: 900 26px/1.15 "Heebo Sign", Arial, sans-serif; }
#radio-card .dots { display: flex; justify-content: center; gap: 7px; margin-top: 8px; }
#radio-card .dots b { width: 20px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.35); }
#radio-card .dots b.on { background: #ffd21f; }
html.touch #radio-card { top: calc(env(safe-area-inset-top, 0px) + 132px); }
.set-contrast #radio-card { background: #000; }
`;

export function createRadioUi({ shot = false } = {}) {
  if (shot || typeof document === 'undefined') return { show() {}, get text() { return ''; } };
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'radio-card';
  el.innerHTML = '<div class="band">רדיו</div><div class="name"><span></span></div><div class="dots"><b></b><b></b><b></b></div>';
  document.body.appendChild(el);
  const name = el.querySelector('.name span'), dots = [...el.querySelectorAll('.dots b')];
  let timer = null;
  return {
    el,
    // i: -1 off, 0..2 the station
    show(label, i) {
      name.textContent = label;
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('show'), i < 0 ? 1400 : 3000);
    },
    get text() { return name.textContent; },
    get visible() { return el.classList.contains('show'); },
  };
}
