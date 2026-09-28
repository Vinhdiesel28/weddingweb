import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareImage } from './image-loading.js';

function fixture() {
  const classes = () => { const s = new Set(); return {add:v=>s.add(v),remove:v=>s.delete(v),contains:v=>s.has(v)}; };
  const image = new EventTarget();
  Object.assign(image, {classList:classes(),parentElement:{classList:classes()},style:{},complete:false,naturalWidth:100,decode:()=>Promise.resolve()});
  return image;
}
const tick = () => new Promise(resolve => setImmediate(resolve));
test('slow load stays hidden until decode finishes', async () => {
  const image = fixture(); let done;
  image.decode = () => new Promise(r => { done = r; });
  prepareImage(image); image.dispatchEvent(new Event('load'));
  assert.equal(image.classList.contains('is-loaded'),false);
  done(); await tick(); assert.equal(image.classList.contains('is-loaded'),true);
});
test('old decode cannot reveal a replacement source', async () => {
  const image = fixture(); let done;
  image.decode = () => new Promise(r => { done = r; });
  prepareImage(image); image.dispatchEvent(new Event('load'));
  prepareImage(image,'new.jpg'); done(); await tick();
  assert.equal(image.classList.contains('is-loaded'),false);
});
test('cached broken image and decode failure use fallback', async () => {
  const image = fixture(); image.complete=true; image.naturalWidth=0;
  prepareImage(image); assert.equal(image.parentElement.classList.contains('image-failed'),true);
  image.naturalWidth=100; image.decode=()=>Promise.reject(new Error('decode'));
  prepareImage(image); await tick();
  assert.equal(image.parentElement.classList.contains('image-failed'),true);
  assert.equal(image.classList.contains('is-loaded'),false);
});
test('cached success and browsers without decode can reveal', async () => {
  const image=fixture(); image.complete=true; image.decode=undefined;
  prepareImage(image); await tick(); assert.equal(image.classList.contains('is-loaded'),true);
});
