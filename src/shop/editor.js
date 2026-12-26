import { choices, cleanName, readShop, saveShop, shopData } from './data.js';
import { createPreview } from './preview.js';
import { flooring, wallSurface } from './surfaces.js';
import { icon } from './icons.js';

const byId = id => document.getElementById(id);
const nav = document.querySelector('nav'), options = byId('options'), saved = byId('saved');
const tabs = {room:'חלל',sign:'שלט',light:'תאורה',shelves:'מדפים',items:'פריטים'};
const titles = { color:'צבע הקירות',wall:'חיפוי',floor:'רצפה',sign:'סוג השלט',light:'אווירה',shelves:'סגנון המדפים',items:'מה להציג כאן?' };
const slots = Array.from({length:9},(_,i) => ['ימין','מרכז','שמאל'][i%3]+' · '+['מדף עליון','מדף אמצעי','מדף תחתון'][Math.floor(i/3)]).concat('שולחן התצוגה');
const previous = [], future = [], samples = new Map();
let data = readShop(), tab='room', current=4, full=false, zoom=false, preview;
const slotMode = () => !full && tab==='items' ? current : -1;

for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
for (const [id,label] of Object.entries(tabs)) {
  const button = document.createElement('button');
  button.dataset.tab = id;
  button.innerHTML = icon(id) + label;
  button.addEventListener('click', () => openTab(id));
  nav.append(button);
}

function swatch(key,id,hue) {
  if (key==='color') return '<span class="sample" style="background:'+hue+'">'+icon('check')+'</span>';
  if (key==='wall' || key==='floor') {
    const cache = id + (key==='wall' ? data.color : '');
    if (!samples.has(cache)) {
      const texture = key==='wall' ? wallSurface(id,choices.color[data.color][1]) : flooring(id);
      const cv=document.createElement('canvas');
      cv.width=240; cv.height=128;
      const image=texture.image;
      const width=key==='wall' ? 316 : image.width;
      cv.getContext('2d').drawImage(image,0,0,width,width*.53,0,0,240,128);
      samples.set(cache,cv.toDataURL());
      texture.dispose();
    }
    return '<span class="sample" style="background-image:url('+samples.get(cache)+')"></span>';
  }
  if (key==='items') return '<span class="sample">'+icon(id)+'</span>';
  if (key==='light') return '<span class="sample" style="--light:'+hue+'">'+icon('light')+'</span>';
  return '<span class="sample '+id+'">'+(key==='sign' ? 'צליל' : '')+'</span>';
}

function picker(key) {
  const selected = key==='items' ? data.items[current] : data[key];
  const label = choices[key][selected][0];
  const grid = Object.entries(choices[key]).map(([id,[name,hue]]) =>
    '<button aria-label="'+name+'" data-key="'+key+'" data-id="'+id+'" aria-pressed="'+(id===selected)+'">'+
    swatch(key,id,hue)+(key==='color' ? '' : name)+'</button>').join('');
  return '<section><h2>'+titles[key]+'<span>'+label+'</span></h2><div class="grid '+key+'">'+grid+'</div></section>';
}

function renderOptions() {
  for (const button of nav.children) button.setAttribute('aria-pressed',button.dataset.tab===tab);
  if (tab==='room') options.innerHTML = ['color','wall','floor'].map(picker).join('');
  else if (tab==='items') {
    options.innerHTML = '<div id="slot"><button aria-label="למדף הקודם" data-step="-1">'+icon('prev')+
      '</button><select aria-label="מיקום בחנות">'+slots.map((name,i) => '<option value="'+i+'">'+name+'</option>').join('')+
      '</select><button aria-label="למדף הבא" data-step="1">'+icon('next')+'</button></div>'+picker(tab);
    const select = options.querySelector('select');
    select.value = current;
    select.onchange = () => selectSlot(Number(select.value));
  } else if (tab==='sign') {
    options.innerHTML = '<form><label for="name">שם החנות<span>עד 14 תווים</span></label>'+
      '<div><input id="name" maxlength="14" autocomplete="off" aria-describedby="notice" placeholder="שם החנות"><button>עדכון</button></div>'+
      '<p id="notice" aria-live="polite">בחרו שם מקורי משלכם.</p></form>'+picker(tab);
    const input=byId('name');
    input.value=data.name;
    options.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const name=cleanName(input.value);
      if (!name) {
        byId('notice').textContent='נסו שם אחר שמכיל אותיות.';
        byId('notice').classList.add('warn');
        input.select();
        return;
      }
      input.value=name;
      change({...data,name});
      input.blur();
    };
  } else options.innerHTML = picker(tab);
  preview?.select(slotMode());
  byId('hint').textContent=tab==='items' ? 'געו במדף אחר כדי לבחור אותו' : 'גררו לסיבוב · געו במדף לעריכה';
  byId('undo').disabled=!previous.length;
  byId('redo').disabled=!future.length;
}
function openTab(id) {
  tab = id;
  options.scrollTop=0;
  renderOptions();
}
function selectSlot(id) {
  if (full) return;
  current = id;
  openTab('items');
}

function commit(next) {
  data=next;
  const ok = saveShop(data);
  saved.textContent=ok ? 'נשמר במכשיר הזה בלבד' : 'השמירה במכשיר לא זמינה';
  saved.classList.toggle('failure',!ok);
  renderOptions();
  preview?.update(data);
}
function change(value) {
  const next=shopData(value);
  if (JSON.stringify(data)===JSON.stringify(next)) return;
  previous.push(data);
  if (previous.length>40) previous.shift();
  future.length=0;
  commit(next);
}
function restore(from,to) {
  if (!from.length) return;
  to.push(data);
  commit(from.pop());
}
options.addEventListener('click',e => {
  const el=e.target.closest('button');
  if (!el) return;
  const {step,key,id}=el.dataset;
  if (step) {
    selectSlot((current+Number(step)+10)%10);
    options.querySelector('[data-step="'+step+'"]').focus({preventScroll:true});
  } else if (key) {
    if (key==='items') {
      const items=data.items.slice();
      items[current]=id;
      change({...data,items});
    } else change({...data,[key]:id});
    options.querySelector('[data-id="'+id+'"]')?.focus({preventScroll:true});
  }
});
byId('undo').onclick=()=>restore(previous,future);
byId('redo').onclick=()=>restore(future,previous);
byId('view').onclick=()=>{
  full=!full;
  document.body.classList.toggle('full',full);
  byId('view').innerHTML=icon(full ? 'shrink' : 'expand');
  byId('view').setAttribute('aria-label',full ? 'חזרה לעריכה' : 'תצוגה מלאה');
  preview?.select(slotMode());
};
byId('zoom').onclick=()=>{
  zoom=!zoom;
  byId('zoom').innerHTML=icon(zoom ? 'out' : 'in');
  byId('zoom').setAttribute('aria-label',zoom ? 'מבט כללי' : 'תקריב');
  preview?.zoom(zoom);
};
addEventListener('keydown',e=>{
  if (e.target.matches('input,select')) return;
  if (e.code==='Escape' && full) byId('view').click();
  if ((e.ctrlKey||e.metaKey) && (e.code==='KeyZ'||e.code==='KeyY')) {
    e.preventDefault();
    byId(e.shiftKey || e.code==='KeyY' ? 'redo' : 'undo').click();
  }
});

renderOptions();
const canvas = document.querySelector('canvas');
function fail() {
  byId('error').textContent='התצוגה התלת־ממדית לא זמינה. אפשר לנסות שוב בדפדפן מעודכן.';
  byId('error').hidden=false;
}
canvas.addEventListener('webglcontextlost',fail);
try {
  await document.fonts.load('900 48px "Heebo Sign"','חנות').catch(()=>{});
  preview=createPreview(canvas,byId('focus'),selectSlot);
  preview.update(data);
  preview.select(slotMode());
} catch (error) {
  console.error(error);
  fail();
}
