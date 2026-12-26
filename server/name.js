const NAME = /[^\u0590-\u05FFa-zA-Z0-9 ._-]/g;
const BAD = ['זונה', 'שרמוט', 'כוס', 'זין', 'מניאק', 'נאצי', 'היטלר', 'hitler', 'nazi', 'fuck', 'nigg', 'ערבוש', 'קוקסינל', 'הומו', 'מחבל', 'חמאס', 'hamas', 'מוות ל', 'sex', 'porn', 'cunt'];
export function cleanName(s) {
  const n = String(s ?? '').normalize('NFC').replace(NAME, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  const flat = n.toLowerCase().replace(/[ ._-]/g, '');
  return !n || BAD.some(b => flat.includes(b.replace(/ /g, ''))) ? '' : n;
}
