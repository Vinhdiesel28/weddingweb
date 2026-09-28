import * as THREE from 'three';

// Original lightweight depth viewer inspired by the linked Codrops experiment.
export function createDepthGallery(dialog, photos, initial, onChange) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 720px)').matches;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'depth-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  dialog.prepend(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 50);
  camera.position.z = 6;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const loader = new THREE.TextureLoader();
  const entries = new Map();
  const textures = new Map();
  let preparedCenter = null, lastColor = null;
  const listeners = new AbortController();
  let position = initial, target = initial, lastIndex = -1, frame = 0, lastTime = 0;
  let destroyed = false, drag = null, wheel = 0, wheelAt = 0, tilt = 0;
  const wrap = n => ((n % photos.length) + photos.length) % photos.length;
  function wake() {
    if (!destroyed && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function fit(entry) {
    const height = 2 * 6 * Math.tan(THREE.MathUtils.degToRad(21));
    const width = height * camera.aspect;
    const base = Math.min(height * .69, width * (mobile ? .88 : .57) / entry.aspect);
    // Enlarge by 30%, capped to keep the photo and viewer controls on screen.
    const h = Math.min(base * 1.3, height * .84, width * .94 / entry.aspect);
    entry.mesh.scale.set(h * entry.aspect, h, 1);
  }
  function ensure() {
    const center = Math.round(position);
    if (center === preparedCenter) return;
    preparedCenter = center;
    const wanted = new Set(Array.from({ length: 5 }, (_, i) => center + i - 2));
    for (const [slot, entry] of entries) {
      if (!wanted.has(slot)) {
        entry.disposed = true; scene.remove(entry.mesh);
        entry.mesh.material.dispose(); entries.delete(slot);
      }
    }
    for (const slot of wanted) {
      if (entries.has(slot)) continue;
      const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(geometry, material);
      const entry = { mesh, aspect: 1, texture: null, disposed: false };
      entries.set(slot, entry); scene.add(mesh);
      const key = wrap(slot);
      let resource = textures.get(key);
      const apply = () => {
        if (destroyed || entry.disposed || !resource.texture) return;
        entry.texture = resource.texture; entry.aspect = resource.aspect; entry.color = resource.color;
        material.map = resource.texture; material.needsUpdate = true;
        fit(entry); wake();
      };
      if (resource) { resource.used = performance.now(); apply(); if (!resource.texture) resource.waiters.push(apply); }
      else {
        resource = {texture:null,waiters:[apply],used:performance.now()};
        textures.set(key, resource);
        loader.load(mobile ? (photos[key].mobileSrc || photos[key].src) : photos[key].src, texture => {
          if (destroyed) { texture.dispose(); return; }
          const img = texture.image;
          texture.colorSpace = THREE.SRGBColorSpace;
          // API images are already resized; no large canvas allocation while swiping.
          resource.texture = texture; resource.aspect = img.width / img.height;
          const sample = document.createElement('canvas'); sample.width = sample.height = 1;
          const ctx = sample.getContext('2d'); ctx.drawImage(img, 0, 0, 1, 1);
          const rgb = ctx.getImageData(0, 0, 1, 1).data;
          resource.color = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
          renderer.initTexture?.(texture);
          resource.waiters.splice(0).forEach(fn => fn());
        }, undefined, () => { resource.failed = true; resource.waiters.length = 0; wake(); });
      }
    }
  }
  function trimTextures() {
    const active = new Set([...entries.keys()].map(wrap));
    for (const [key, resource] of [...textures].sort((a,b) => a[1].used - b[1].used)) {
      if (textures.size <= 9) break;
      if (!active.has(key) && resource.texture) { resource.texture.dispose(); textures.delete(key); }
    }
  }
  function resize() {
    renderer.setSize(dialog.clientWidth, dialog.clientHeight);
    camera.aspect = dialog.clientWidth / Math.max(1, dialog.clientHeight);
    camera.updateProjectionMatrix(); entries.forEach(fit); wake();
  }
  function render(time) {
    frame = 0;
    if (destroyed || document.hidden) return;
    const dt = Math.min(40, lastTime ? time - lastTime : 16); lastTime = time;
    const destination = textures.get(wrap(Math.round(target)));
    const canAdvance = !!(destination?.texture || destination?.failed);
    const goal = canAdvance ? target : position;
    position += (goal - position) * (reduced.matches ? 1 : 1 - Math.exp(-dt / 100));
    if (Math.abs(target - position) < .0005) position = target;
    ensure(); trimTextures();
    for (const [slot, entry] of entries) {
      const d = slot - position;
      entry.mesh.position.set(d * (mobile ? 1.05 : 1.7) + tilt * .08, d * -.13, -Math.abs(d) * 2.8);
      entry.mesh.rotation.y = reduced.matches ? 0 : d * -.14 + tilt * .025;
      entry.mesh.material.opacity = entry.texture ? Math.max(0, 1 - Math.abs(d) * .44) : 0;
      entry.mesh.renderOrder = 10 - Math.round(Math.abs(d) * 3);
    }
    const selected = Math.round(position), entry = entries.get(selected);
    dialog.classList.toggle('depth-ready', !!entry?.texture);
    if (entry?.color && entry.color !== lastColor) { lastColor = entry.color; dialog.style.setProperty('--depth-color', lastColor); }
    if (selected !== lastIndex) { lastIndex = selected; onChange(wrap(selected)); }
    renderer.render(scene, camera);
    if (canAdvance && Math.abs(target - position) > .0005) wake();
  }
  function go(direction) {
    target = Math.round(target) + direction;
    target = Math.max(Math.round(position) - 2, Math.min(Math.round(position) + 2, target));
    wake();
  }
  function on(node, type, handler, options = {}) {
    node.addEventListener(type, handler, { ...options, signal: listeners.signal });
  }
  on(dialog, 'wheel', event => {
    if (event.ctrlKey) return;
    event.preventDefault(); event.stopPropagation();
    const now = performance.now();
    if (now - wheelAt > 180) wheel = 0;
    wheelAt = now;
    const value = (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    wheel += Math.max(-55, Math.min(55, value));
    if (Math.abs(wheel) >= 90) { go(Math.sign(wheel)); wheel = 0; }
  }, { passive: false });
  on(dialog, 'pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: target };
    dialog.setPointerCapture(event.pointerId);
  });
  on(dialog, 'pointermove', event => {
    if (drag?.id === event.pointerId) {
      const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
      target = drag.start + Math.max(-1.4, Math.min(1.4, (Math.abs(dx) > Math.abs(dy) ? dx : dy) / 180));
      wake();
    } else if (event.pointerType === 'mouse' && !reduced.matches) {
      tilt = event.clientX / Math.max(1, innerWidth) - .5; wake();
    }
  });
  function end(event, cancel = false) {
    if (drag?.id !== event.pointerId) return;
    target = cancel ? drag.start : Math.round(target);
    drag = null;
    if (dialog.hasPointerCapture(event.pointerId)) dialog.releasePointerCapture(event.pointerId);
    wake();
  }
  on(dialog, 'pointerup', event => end(event));
  on(dialog, 'pointercancel', event => end(event, true));
  on(dialog, 'lostpointercapture', event => end(event, true));
  on(dialog, 'keydown', event => {
    if (['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(event.key)) {
      event.preventDefault(); event.stopPropagation(); go(['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1);
    }
  });
  on(window, 'resize', resize);
  on(document, 'visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; drag = null; target = Math.round(target); }
    else { lastTime = 0; wake(); }
  });
  on(reduced, 'change', wake);
  on(canvas, 'webglcontextlost', event => { event.preventDefault(); dispose(); });
  function dispose() {
    if (destroyed) return;
    destroyed = true; listeners.abort(); cancelAnimationFrame(frame);
    entries.forEach(entry => { entry.disposed = true; entry.mesh.material.dispose(); });
    textures.forEach(resource => resource.texture?.dispose()); textures.clear();
    entries.clear(); geometry.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    dialog.classList.remove('depth-ready'); dialog.style.removeProperty('--depth-color');
  }
  ensure(); resize();
  return { go, dispose, get alive() { return !destroyed; } };
}
