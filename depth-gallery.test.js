import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// Controller/resource lifecycle checks; these do not measure real GPU performance.
function setup() {
  const jobs = new Map(), loads = new Map(); let id = 0, now = 0, current = -1, disposed = 0;
  class Surface {
    constructor() { this.events = {}; this.clientWidth = 390; this.clientHeight = 844; this.style = { setProperty(){}, removeProperty(){} }; this.classList = { toggle(){}, remove(){} }; }
    addEventListener(name, fn, options) { (this.events[name] ||= []).push({fn, options}); }
    emit(name, event = {}) { for (const x of this.events[name] || []) if (!x.options?.signal?.aborted) x.fn(event); }
    setAttribute() {} prepend() {} remove() {} setPointerCapture() {} hasPointerCapture() { return false; }
  }
  class Disposable { dispose() { disposed++; } }
  const vec = () => ({set(){}});
  const THREE = {
    WebGLRenderer: class extends Disposable { constructor() { super(); this.domElement = new Surface(); } setPixelRatio(){} setSize(){} render(){} forceContextLoss(){} },
    Scene: class { add(){} remove(){} },
    PerspectiveCamera: class { constructor() { this.position = {}; this.aspect = 1; } updateProjectionMatrix(){} },
    PlaneGeometry: Disposable,
    TextureLoader: class { load(url, done) { loads.set(url,(loads.get(url)||0)+1); done({ image:{width:800,height:1000},dispose(){} }); } },
    MeshBasicMaterial: class extends Disposable { constructor(props) { super(); Object.assign(this, props); } },
    Mesh: class { constructor(g,m) { this.material=m; this.position=vec(); this.scale=vec(); this.rotation={}; } },
    CanvasTexture: Disposable,
    MathUtils:{degToRad:n=>n*Math.PI/180}, SRGBColorSpace:'srgb'
  };
  const document = new Surface(); document.createElement = () => ({getContext:()=>({drawImage(){},getImageData:()=>({data:[100,120,110]})})});
  const window = new Surface(); const media = new Surface(); media.matches=false;
  const context = {THREE,document,window,AbortController,matchMedia:()=>media,devicePixelRatio:2,innerWidth:390,innerHeight:844,
    performance:{now:()=>now},requestAnimationFrame:fn=>{ jobs.set(++id,fn); return id; },cancelAnimationFrame:n=>jobs.delete(n)};
  vm.createContext(context);
  const source=readFileSync(new URL('./depth-gallery.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/,'').replace('export function','function');
  vm.runInContext(source,context);
  const dialog=new Surface();
  const viewer=context.createDepthGallery(dialog,Array.from({length:9},(_,i)=>({src:String(i)})),4,i=>{current=i;});
  function flush() { for(let i=0;jobs.size && i<300;i++){ const work=[...jobs.values()];jobs.clear();now+=16;work.forEach(fn=>fn(now)); } assert.equal(jobs.size,0); }
  flush();
  return {dialog,viewer,document,flush,loads,current:()=>current,pending:()=>jobs.size,disposed:()=>disposed};
}
test('depth viewer opens selected photo, advances and becomes idle',()=>{
  const r=setup();assert.equal(r.current(),4);r.viewer.go(1);r.flush();assert.equal(r.current(),5);assert.equal(r.pending(),0);
});
test('touch drag and cancel settle without locking navigation',()=>{
  const r=setup();const base={isPrimary:true,button:0,pointerId:1,clientX:220,clientY:300,target:{closest:()=>null}};
  r.dialog.emit('pointerdown',base);r.dialog.emit('pointermove',{...base,clientX:20});r.dialog.emit('pointerup',base);r.flush();assert.equal(r.current(),5);
  r.dialog.emit('pointerdown',base);r.dialog.emit('pointermove',{...base,clientX:20});r.dialog.emit('pointercancel',base);r.flush();assert.equal(r.current(),5);
});
test('close releases GPU resources and aborts event listeners',()=>{
  const r=setup();r.viewer.go(1);r.viewer.dispose();assert.equal(r.viewer.alive,false);assert.equal(r.pending(),0);assert.ok(r.disposed()>5);
  r.dialog.emit('keydown',{key:'ArrowRight',preventDefault(){},stopPropagation(){}});assert.equal(r.pending(),0);
});
test('hidden document stops rendering and resumes when visible',()=>{
  const r=setup();r.viewer.go(1);r.document.hidden=true;r.document.emit('visibilitychange');assert.equal(r.pending(),0);
  r.document.hidden=false;r.document.emit('visibilitychange');r.flush();assert.equal(r.current(),5);
});
test('repeated forward/backward viewing reuses decoded textures',()=>{
  const r=setup();
  for(let i=0;i<12;i++){r.viewer.go(1);r.flush();}
  for(let i=0;i<12;i++){r.viewer.go(-1);r.flush();}
  assert.equal(r.current(),4);
  assert.equal(r.loads.size,9);
  for(const count of r.loads.values()) assert.equal(count,1);
});
