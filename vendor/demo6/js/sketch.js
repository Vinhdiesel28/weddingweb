// Adapted from Codrops Sketch: demand rendering, bounded textures, modal lifecycle.
export class Sketch {
  constructor({ dialog, photos, initial = 0, onChange, fragment }) {
    const THREE = window.THREE;
    this.dialog = dialog; this.photos = photos; this.current = initial; this.onChange = onChange;
    this.alive = true; this.busy = true; this.cache = new Map(); this.listeners = new AbortController();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.mobile = matchMedia('(max-width:720px)').matches;
    this.stage = document.createElement('div'); this.stage.className = 'demo6-stage';
    dialog.prepend(this.stage);
    try { this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false }); }
    catch (error) { this.stage.remove(); throw error; }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1 : 1.5));
    this.stage.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2); this.camera.position.z = 1;
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      uniforms: { progress: { value: 0 }, intensity: { value: 1 },
        texture1: { value: null }, texture2: { value: null }, displacement: { value: null },
        resolution: { value: new THREE.Vector4(1, 1, 1, 1) }, resolution2: { value: new THREE.Vector4(1, 1, 1, 1) } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,1.0);}',
      fragmentShader: fragment
    });
    this.scene.add(new THREE.Mesh(this.geometry, this.material));
    this.listen(window, 'resize', () => this.resize());
    this.listen(this.stage, 'pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      this.drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
      this.stage.setPointerCapture(event.pointerId);
    });
    this.listen(this.stage, 'pointerup', event => {
      if (!this.drag || this.drag.id !== event.pointerId) return;
      const dx = event.clientX - this.drag.x, dy = event.clientY - this.drag.y; this.drag = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) this.go(dx < 0 ? 1 : -1);
      // A tap reveals the modal controls; only a swipe changes the photo.
    });
    this.listen(this.stage, 'pointercancel', () => { this.drag = null; });
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) this.tween?.pause(); else { this.tween?.resume(); this.render(); }
    });
    this.listen(this.renderer.domElement, 'webglcontextlost', event => {
      event.preventDefault(); this.fallback();
    });
    this.resize();
    this.start();
  }
  listen(node, name, handler) { node.addEventListener(name, handler, { signal: this.listeners.signal }); }
  source(index) { const p = this.photos[index]; return this.mobile ? (p.mobileSrc || p.src) : p.src; }
  load(url) {
    return new Promise((resolve, reject) => {
      new window.THREE.TextureLoader().load(url, texture => {
        if (!this.alive) { texture.dispose(); reject(new Error('Viewer closed')); return; }
        texture.generateMipmaps = false; texture.minFilter = window.THREE.LinearFilter;
        resolve(texture);
      }, undefined, reject);
    });
  }
  texture(index) {
    if (!this.cache.has(index)) {
      const item = { texture: null };
      item.promise = this.load(this.source(index)).catch(error => {
        const thumb = this.photos[index].thumb;
        if (thumb && thumb !== this.source(index) && this.alive) return this.load(thumb);
        throw error;
      }).then(texture => { item.texture = texture; return texture; }).catch(error => {
        this.cache.delete(index); throw error;
      });
      this.cache.set(index, item);
    }
    return this.cache.get(index).promise;
  }
  async start() {
    try {
      const [texture, displacement] = await Promise.all([
        this.texture(this.current),
        this.load(new URL('../img/disp1.jpg', import.meta.url).href).then(texture => {
          this.displacement = texture; return texture;
        })
      ]);
      if (!this.alive) return;
      this.material.uniforms.texture1.value = texture;
      this.material.uniforms.texture2.value = texture;
      this.material.uniforms.displacement.value = displacement;
      this.busy = false; this.resize();
      this.dialog.classList.add('demo6-ready');
      this.dialog.classList.remove('demo6-loading');
      this.warmNeighbors();
    } catch { if (this.alive) this.fallback(); }
  }
  cover(texture, vector) {
    const aspect = texture ? texture.image.width / texture.image.height : 1;
    const ratio = this.stage.clientWidth / Math.max(1, this.stage.clientHeight);
    vector.set(this.stage.clientWidth, this.stage.clientHeight, Math.min(1, ratio / aspect), Math.min(1, aspect / ratio));
  }
  resize() {
    if (!this.alive) return;
    this.renderer.setSize(this.stage.clientWidth, this.stage.clientHeight);
    this.cover(this.material.uniforms.texture1.value, this.material.uniforms.resolution.value);
    this.cover(this.material.uniforms.texture2.value, this.material.uniforms.resolution2.value);
    this.render();
  }
  render() {
    if (this.alive && !document.hidden && this.material.uniforms.texture1.value) this.renderer.render(this.scene, this.camera);
  }
  wrap(index) { return (index + this.photos.length) % this.photos.length; }
  warmNeighbors() {
    if (!this.alive || navigator.connection?.saveData) return;
    for (const index of [this.wrap(this.current + 1), this.wrap(this.current - 1)]) this.texture(index).catch(() => {});
    const keep = new Set([this.current, this.wrap(this.current + 1), this.wrap(this.current - 1)]);
    for (const [index, item] of this.cache) {
      if (!keep.has(index) && item.texture) { item.texture.dispose(); this.cache.delete(index); }
    }
  }
  async go(direction) {
    if (!this.alive || this.busy || this.photos.length < 2) return;
    this.busy = true; this.dialog.classList.add('demo6-loading');
    const next = this.wrap(this.current + direction);
    try {
      const texture = await this.texture(next);
      if (!this.alive) return;
      this.dialog.classList.remove('demo6-loading');
      this.material.uniforms.texture2.value = texture;
      this.material.uniforms.intensity.value = this.reduced.matches ? 0 : direction;
      this.cover(texture, this.material.uniforms.resolution2.value);
      this.tween = window.TweenMax.to(this.material.uniforms.progress, this.reduced.matches ? .12 : 1.15, {
        value: 1, ease: window.Power2.easeInOut, onUpdate: () => this.render(),
        onComplete: () => {
          if (!this.alive) return;
          this.current = next;
          this.material.uniforms.texture1.value = texture;
          this.material.uniforms.resolution.value.copy(this.material.uniforms.resolution2.value);
          this.material.uniforms.progress.value = 0;
          this.busy = false; this.onChange(next); this.render(); this.warmNeighbors();
        }
      });
    } catch {
      if (!this.alive) return;
      this.busy = false; this.dialog.classList.remove('demo6-loading');
      this.dialog.querySelector('.depth-hint').textContent = 'Ảnh chưa tải được. Bấm mũi tên để thử lại · Esc để đóng';
    }
  }
  fallback() {
    this.dispose();
    this.dialog.classList.add('depth-fallback');
    this.dialog.querySelector('.depth-hint').textContent = 'Dùng mũi tên để chuyển ảnh · Esc để đóng';
  }
  dispose() {
    if (!this.alive) return;
    this.alive = false; this.tween?.kill(); this.listeners.abort();
    for (const item of this.cache.values()) item.texture?.dispose();
    this.cache.clear(); this.displacement?.dispose(); this.geometry.dispose(); this.material.dispose();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.stage.remove();
    this.dialog.classList.remove('demo6-ready', 'demo6-loading');
  }
}

