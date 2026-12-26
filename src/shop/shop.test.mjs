import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, shopData, readShop, saveShop, STORE } from './data.js';
import { cleanName as playerName } from '../../server/world.js';

test('signs pass the game filter and empty or reserved names do not become signs', () => {
  const hebrew = ' חנות  הבדיקה ';
  assert.equal(cleanName(hebrew), playerName(hebrew));
  assert.equal(cleanName(hebrew), 'חנות הבדיקה');
  for (const v of ['n.a z-i', 'G_T A', 'ב י ג', '😀', {}, undefined]) {
    assert.equal(cleanName(v), '');
    assert.equal(shopData({ name:v }).name, shopData().name);
  }
  assert.equal(cleanName('a'.repeat(80)).length,14);
});

test('a shop uses ten independent slots and only built-in choices', () => {
  const items = ['radio', 'empty', '__proto__', 42, ['speakers']];
  const data = shopData({ items, color:'clay', floor:'http://example.com', light:'constructor', wall:{}, html:'<img>' });
  assert.deepEqual(data, { ...shopData(), color:'clay', items:['radio','empty',...shopData().items.slice(2)] });
  const copy = shopData(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(copy,data);
  copy.items[0]='plant';
  assert.equal(data.items[0],'radio');
  assert.ok(JSON.stringify(data).length < 512);
});

test('local save survives a reload and handles corrupt or inaccessible storage', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(() => {
    if (old) Object.defineProperty(globalThis,'localStorage',old);
    else delete globalThis.localStorage;
  });
  let stored = 'bad json';
  Object.defineProperty(globalThis,'localStorage',{ configurable:true, value:{
    getItem(key) { assert.equal(key,STORE); return stored; },
    setItem(key,value) { assert.equal(key,STORE); stored=value; },
  } });
  assert.deepEqual(readShop(),shopData());
  const design = shopData({ name:'חנות הבדיקה', color:'ink', light:'night', items:['plant','radio'] });
  assert.equal(saveShop(design),true);
  assert.deepEqual(readShop(),design);
  Object.defineProperty(globalThis,'localStorage',{ get() { throw new Error('disabled'); } });
  assert.equal(saveShop(design),false);
  assert.deepEqual(readShop(),shopData());
});
