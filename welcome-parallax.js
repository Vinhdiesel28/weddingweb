const slide = document.querySelector('#welcome');
const scene = document.querySelector('#welcomeScene');
const opening = document.querySelector('#opening');
const openButton = document.querySelector('#openInvitation');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(pointer:fine)');
let instance, starting = false, ready = false, granted = false;
let sensorReady = false;
const needsPermission = typeof window.DeviceOrientationEvent?.requestPermission === 'function';
function visible() {
  return opening.hidden && slide.classList.contains('is-active') && !document.hidden && !document.querySelector('dialog[open]');
}
function library() {
  if (window.Parallax) return Promise.resolve();
  return new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = new URL('./vendor/parallax/parallax.min.js',import.meta.url).href;
    script.onload = resolve; script.onerror = reject; document.head.append(script);
  });
}
async function start() {
  if (starting || ready || ![...scene.querySelectorAll('img')].every(image=>image.getAttribute('src'))) return;
  starting = true;
  try {
    await Promise.all([...scene.querySelectorAll('img')].map(image=>image.decode()));
    ready = true;
    if (!reduced.matches && !navigator.connection?.saveData) await makeInstance();
    sync();
  } catch { starting = false; /* The original Welcome image remains the fallback. */ }
}
async function makeInstance() {
  await library();
  instance = new window.Parallax(scene, {
    relativeInput:true, inputElement:slide, hoverOnly:true, clipRelativeInput:true,
    scalarX:1.8, scalarY:1.2, limitX:10, limitY:6, frictionX:.045, frictionY:.045,
    calibrateX:true, calibrateY:true, pointerEvents:false
  });
  instance.disable();
  if (needsPermission && !granted) { instance.orientationSupport=false; instance.motionSupport=false; }
}
function sync() {
  const allowed = !reduced.matches && !navigator.connection?.saveData;
  const motionAllowed = fine.matches || (sensorReady && (!needsPermission || granted));
  scene.classList.toggle('is-ready', ready && allowed && motionAllowed);
  if (instance) {
    if (visible() && allowed && motionAllowed) instance.enable();
    else {
      instance.disable();
      scene.querySelectorAll('.welcome-layer').forEach(layer=>{layer.style.transform='translate3d(0,0,0)';});
    }
  }
  if (!ready) void start();
}
openButton.addEventListener('click', async event => {
  // Permission must be requested directly within the trusted opening gesture.
  if (!event.isTrusted || fine.matches || reduced.matches || navigator.connection?.saveData) return;
  try {
    if (needsPermission && await window.DeviceOrientationEvent.requestPermission() !== 'granted') return;
    granted = true;
    // Keep the original photo unless actual sensor readings arrive.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    window.addEventListener('deviceorientation', event => {
      if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
      clearTimeout(timeout); controller.abort(); sensorReady = true;
      if (instance) { instance.disable(); instance.orientationSupport=true; instance.motionSupport=false; }
      sync();
    }, { signal:controller.signal });
    sync();
  } catch { granted = false; sync(); }
});
const observer = new MutationObserver(sync);
observer.observe(slide,{attributes:true,attributeFilter:['class']});
observer.observe(scene,{subtree:true,attributes:true,attributeFilter:['src']});
observer.observe(opening,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',sync);
fine.addEventListener('change',sync);
window.addEventListener('pagehide',()=>instance?.disable());
window.addEventListener('pageshow',sync);
sync();
