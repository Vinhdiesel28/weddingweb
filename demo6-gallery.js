let libraries;
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(src, import.meta.url).href;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('Không tải được trình xem ảnh')); };
    document.head.append(script);
  });
}
export function warmDemo6() {
  if (!libraries) libraries = (async () => {
    if (!window.THREE) await loadScript('./vendor/demo6/js/three.js');
    if (!window.TweenMax) await loadScript('./vendor/demo6/js/gsap.js');
    return import('./vendor/demo6/js/demo6.js?v=86');
  })().catch(error => { libraries = null; throw error; });
  return libraries;
}
export async function createDemo6Gallery(dialog, photos, initial, onChange) {
  const { createDemo6 } = await warmDemo6();
  if (!dialog.open) return null;
  return createDemo6({ dialog, photos, initial, onChange });
}
