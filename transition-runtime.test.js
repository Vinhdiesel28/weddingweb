import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Gesture, consumeScroll, verticalPose, IntentQueue } from './slide-navigation.js';
import { prepareImage } from './image-loading.js';

// Isolated DOM/event doubles: exercise the production controller without a browser.
function runtime(initial = 'welcome', reduced = false) {
  class Element {
    constructor(id = '') {
      this.id = id; this.style = {}; this.dataset = {title:id}; this.listeners = {};
      this.scrollTop = 0; this.scrollHeight = this.clientHeight = 800;
      this.classes = new Set(); this.captured = new Set();
      this.classList = {add:(x)=>this.classes.add(x),remove:(x)=>this.classes.delete(x),
        contains:(x)=>this.classes.has(x),toggle:(x,on)=>on?this.classes.add(x):this.classes.delete(x)};
    }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
    fire(type, event) { for (const fn of this.listeners[type] || []) fn(event); }
    setAttribute() {} focus() {} pause() {} removeAttribute() {}
    querySelector() { return this.content; }
    closest(selector) { return selector === '[data-scroll]' && this.isContent ? this : null; }
    setPointerCapture(id) { this.captured.add(id); }
    hasPointerCapture(id) { return this.captured.has(id); }
    releasePointerCapture(id) { this.captured.delete(id); }
  }
  const slides = ['welcome','invitation','venue','album','rsvp','thanks'].map(id => {
    const slide = new Element(id); slide.content = new Element(); slide.content.isContent = true; return slide;
  });
  const elements = new Map();
  const get = selector => { if (!elements.has(selector)) elements.set(selector, new Element(selector)); return elements.get(selector); };
  const document = new Element(); document.body = new Element();
  document.querySelector = selector => selector === 'dialog[open]' ? null : get(selector);
  document.querySelectorAll = selector => selector === '.slide' ? slides : [];
  let now = 0, id = 0; const jobs = new Map();
  const schedule = (fn, delay) => { jobs.set(++id, {fn,time:now+delay}); return id; };
  const window = new Element();
  const context = {
    Gesture, consumeScroll, verticalPose, IntentQueue, prepareImage, document, window,
    location:{hash:'#'+initial,pathname:'/',search:''}, history:{replaceState(){}},
    innerWidth:390, innerHeight:800, navigator:{}, URLSearchParams,
    performance:{now:()=>now},
    matchMedia:q=>({matches:q.includes('reduced-motion') && reduced,addEventListener(){}}),
    sessionStorage:{getItem:()=> 'true',setItem(){}},
    getComputedStyle:element=>({touchAction:'pinch-zoom',overflowY:element.overflowY || 'auto'}),
    setTimeout:(fn,delay)=>schedule(fn,delay),clearTimeout:key=>jobs.delete(key),
    requestAnimationFrame:fn=>schedule(fn,16),cancelAnimationFrame:key=>jobs.delete(key),
  };
  const source = readFileSync(new URL('./script.js',import.meta.url),'utf8').replace(/^import .*?;\r?\n/gm, '');
  vm.runInNewContext(source, context);
  function advance(ms) {
    const until = now + ms;
    for (let n = 0; n < 10000; n++) {
      const next = [...jobs].filter(([,j])=>j.time<=until).sort((a,b)=>a[1].time-b[1].time)[0];
      if (!next) { now = until; return; }
      jobs.delete(next[0]); now = next[1].time; next[1].fn(now);
    }
    throw new Error('Animation failed to settle');
  }
  const deck = get('.deck');
  function swipe(delta, pointerId = 1, cancel = false) {
    const active = slides.find(slide=>slide.classes.has('is-active'));
    const base = {pointerId,pointerType:'touch',isPrimary:true,button:0,clientX:150,
      clientY:450,target:active.content,cancelable:true,preventDefault(){}};
    deck.fire('pointerdown',base);
    document.fire('pointermove',{...base,clientY:450-delta});
    advance(16);
    document.fire(cancel?'pointercancel':'pointerup',{...base,clientY:450-delta});
  }
  advance(1000);
  function wheel(delta) {
    const active = slides.find(slide=>slide.classes.has('is-active'));
    deck.fire('wheel',{deltaY:delta,deltaX:0,deltaMode:0,ctrlKey:false,target:active.content,preventDefault(){}});
  }
  return {slides, advance, swipe, wheel, active:()=>slides.find(s=>s.classes.has('is-active')).id};
}
test('a strong continuous wheel burst only advances one page', () => {
  const r = runtime();
  for (let i=0;i<60;i++) { r.wheel(120); r.advance(20); }
  r.advance(1600);
  assert.equal(r.active(),'invitation');
});

test('Welcome decorative overflow does not trap wheel navigation', () => {
  const r = runtime();
  r.slides[0].content.overflowY = 'hidden';
  r.slides[0].content.scrollHeight = 1000;
  for (let i=0;i<3;i++) { r.wheel(120); r.advance(20); }
  r.advance(1000);
  assert.equal(r.active(), 'invitation');
});

test('a new wheel burst after quiet can advance again', () => {
  const r = runtime();
  for (let i=0;i<3;i++) { r.wheel(120); r.advance(20); }
  r.advance(400);
  for (let i=0;i<3;i++) { r.wheel(120); r.advance(20); }
  r.advance(1000);
  assert.equal(r.active(),'venue');
});

test('wheel up leaves a long album after reaching its top without a pause', () => {
  const r = runtime('album');
  const content = r.slides[3].content;
  content.scrollHeight = 2400; content.scrollTop = 120;
  r.wheel(-120); r.advance(20);
  // The browser consumed the native scroll to the top.
  content.scrollTop = 0;
  for (let i=0;i<3;i++) { r.wheel(-120); r.advance(20); }
  r.advance(1000);
  assert.equal(r.active(), 'venue');
});
test('a second swipe accelerates the first landing without skipping a page', () => {
  const r = runtime(); r.swipe(260); r.advance(30); r.swipe(260,2);
  r.advance(1100); assert.equal(r.active(),'venue');
});
test('touch swipe transitions vertically then resets all transient styles', () => {
  const r = runtime(); r.swipe(260); r.advance(900);
  assert.equal(r.active(),'invitation');
  assert.equal(r.slides[1].style.clipPath,'');
  assert.equal(r.slides[1].content.style.transform,'');
});
test('second touch swipe queues without interrupting the first animation', () => {
  const r = runtime(); r.swipe(260); r.advance(80); r.swipe(260,2);
  assert.equal(r.active(),'welcome');
  r.advance(1800); assert.equal(r.active(),'venue');
});
test('opposite queued swipe returns to the starting page', () => {
  const r = runtime(); r.swipe(260); r.advance(80); r.swipe(-260,2);
  r.advance(1800); assert.equal(r.active(),'welcome');
});
test('short and cancelled touch swipes do not navigate', () => {
  const r = runtime(); r.swipe(60); r.advance(500); assert.equal(r.active(),'welcome');
  r.swipe(260,2,true); r.advance(500); assert.equal(r.active(),'welcome');
});
test('last slide can swipe backward and reduced motion still navigates', () => {
  const r = runtime('thanks'); r.swipe(-260); r.advance(900); assert.equal(r.active(),'rsvp');
  const minimal = runtime('welcome',true); minimal.swipe(260); minimal.advance(32);
  assert.equal(minimal.active(),'invitation');
});
