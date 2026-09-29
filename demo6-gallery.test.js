import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const tick = () => new Promise(resolve => setImmediate(resolve));
async function fixture(fail = false) {
  let changed = -1, renders = 0, disposed = 0;
  const loads = [];
  class Element extends EventTarget {
    constructor() { super(); this.clientWidth = 390; this.clientHeight = 844; this.classes = new Set(); this.classList = {add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n))}; }
    prepend() {} append() {} remove() {} setPointerCapture() {} querySelector() { return {}; }
  }
  class Disposable { dispose() { disposed++; } }
  const THREE = {
    WebGLRenderer: class extends Disposable { constructor(){super();this.domElement=new Element();} setPixelRatio(){} setSize(){} render(){renders++;} forceContextLoss(){} },
    Scene: class { add(){} }, OrthographicCamera: class { constructor(){this.position={};} },
    PlaneGeometry: Disposable, Vector4: class {set(){} copy(){}}, Mesh: class {}, LinearFilter:1,
    ShaderMaterial: class extends Disposable {constructor(options){super();Object.assign(this,options);}},
    TextureLoader: class {load(url,resolve,progress,reject){loads.push(url);queueMicrotask(()=>fail?reject(new Error('offline')):resolve({image:{width:1600,height:1000},dispose(){disposed++;}}));}}
  };
  const window = new Element(); window.THREE = THREE; window.Power2 = {easeInOut:0};
  window.TweenMax = {to(target,duration,options){target.value=1;options.onUpdate();options.onComplete();return {kill(){},pause(){},resume(){}};}};
  const document = new Element(); document.createElement=()=>new Element();
  const source = readFileSync(new URL('./vendor/demo6/js/sketch.js',import.meta.url),'utf8').replace('export class Sketch','globalThis.Sketch = class Sketch').replaceAll('import.meta.url',JSON.stringify(import.meta.url));
  const context = {window,document,matchMedia:()=>({matches:false}),devicePixelRatio:1,navigator:{},AbortController,URL,queueMicrotask};
  vm.runInNewContext(source,context);
  const dialog = new Element();
  const viewer = new context.Sketch({dialog,photos:Array.from({length:8},(_,i)=>({src:`photo-${i}`})),initial:3,onChange:i=>changed=i,fragment:''});
  await tick();
  return {viewer,dialog,loads,changed:()=>changed,renders:()=>renders,disposed:()=>disposed};
}
test('demo6 loads current and neighboring images only, idle has no render loop',async()=>{
  const r=await fixture(); assert.equal(r.viewer.busy,false); assert.equal(r.dialog.classes.has('demo6-ready'),true);
  assert.equal(r.loads.filter(x=>x.startsWith('photo')).length,3);
  const count=r.renders(); await tick(); assert.equal(r.renders(),count); r.viewer.dispose();
});
test('demo6 moves in both directions and disposes resources on close',async()=>{
  const r=await fixture(); await r.viewer.go(1); await tick(); assert.equal(r.changed(),4);
  await r.viewer.go(-1); await tick(); assert.equal(r.changed(),3);
  r.viewer.dispose(); assert.equal(r.viewer.alive,false); assert.ok(r.disposed()>=5);
});
test('demo6 failure reveals the HTML fallback',async()=>{
  const r=await fixture(true); assert.equal(r.viewer.alive,false); assert.equal(r.dialog.classes.has('depth-fallback'),true);
});
