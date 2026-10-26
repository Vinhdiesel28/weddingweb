(async () => {
const canvas = document.getElementById('galleryCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

let sharedPhotos = [];
try {
  if (window.parent !== window) sharedPhotos = window.parent.albumExplorerPhotos || [];
} catch { /* Standalone gallery retains its ordinary image sources. */ }
if (!sharedPhotos.length) {
  const response = await fetch(new URL('../album/manifest.json',location.href), {cache:'no-cache'});
  if (!response.ok) throw new Error('Không tải được danh sách album.');
  const library = await response.json();
  if (!Array.isArray(library) || !library.length) throw new Error('Album chưa có ảnh.');
  sharedPhotos = library.map(photo => ({...photo,
    src:new URL('../' + (photo.mobileSrc || photo.thumb || photo.src),location.href).href,
    fullSrc:new URL('../' + photo.src,location.href).href
  }));
}
const sources = sharedPhotos.map(photo => photo.src);
const viewerSources = sources.map((src,i) => {
  if (sharedPhotos[i]?.fullSrc) return sharedPhotos[i].fullSrc;
  const url = new URL(src, document.baseURI);
  if (url.pathname.endsWith('/api/album/image')) url.searchParams.set('size', '1920');
  else url.pathname = url.pathname.replace(/-(640|1024)\.webp$/, '-1920.webp');
  return url.href;
});
const photoInfo = [
  { title: 'Ánh sáng đầu ngày', description: 'Cặp đôi bên hồ dưới ánh nắng dịu.' },
  { title: 'Dưới tán cây', description: 'Một bước đi cùng nhau dưới tán cây lớn.' },
  { title: 'Bên nhau', description: 'Hai bàn tay nắm chặt trước mặt hồ.' },
  { title: 'Khoảng trời riêng', description: 'Cô dâu và chú rể dưới khoảng trời xanh.' },
  { title: 'Chạm', description: 'Một khoảnh khắc rất gần giữa hai người.' },
  { title: 'Lời hứa', description: 'Cặp đôi trong khu vườn của ngày cưới.' },
  { title: 'Cùng đi về phía trước', description: 'Bước chân giữa cánh đồng lúc chiều xuống.' },
  { title: 'Ngày mai của chúng mình', description: 'Cùng nhìn về hồ và dãy núi phía xa.' }
];
const photoTitles = ['Chạm', 'Tình', 'Thương', 'Duyên', 'Mộng', 'Nhớ', 'Đợi', 'Hẹn', 'Yêu', 'Mến', 'Vương'];
const viewer = document.getElementById('viewer');
const viewerImage = document.getElementById('viewerImage');
const viewerTitle = document.getElementById('viewerTitle');
const viewerCount = document.getElementById('viewerCount');
const viewerMedia = document.getElementById('viewerMedia');
const fallbackSizes = [
  [1024, 684], [1024, 683], [1024, 683], [1024, 684],
  [1024, 684], [819, 1024], [1024, 683], [640, 427]
];
const sourceSizes = sources.map((_,i) => sharedPhotos[i]?.width && sharedPhotos[i]?.height
  ? [sharedPhotos[i].width,sharedPhotos[i].height] : fallbackSizes[i % fallbackSizes.length]);
const images = sources.map((src, i) => {
  const shared = sharedPhotos[i]?.image;
  if (shared?.getAttribute('src')) {
    shared.addEventListener('load', requestDraw);
    shared.addEventListener('error', requestDraw);
    return shared;
  }
  const image = new Image();
  image.decoding = 'async';
  image.onload = requestDraw;
  image.onerror = requestDraw;
  image.gallerySource = src; // Request only when this photo enters the visible grid.
  return image;
});
function gcd(a,b) { return b ? gcd(b,a % b) : a; }
const imageStride = [5,7,3,1].find(step => gcd(step,images.length) === 1);

let imageHeight, rowStep, photoWidths, patternWidth, widestPhoto;
let rowOffsets, horizontalPeriod, verticalPeriod;
function measureTiles(width, height) {
  // Around two landscape tiles across and three to four rows on a phone.
  // Balance tile area against the screen rather than using width alone.
  imageHeight = width <= 600 ? Math.max(width * .44, Math.min(width * .62, Math.sqrt(width * height / 9))) : 300;
  const gap = 0;
  rowStep = imageHeight + gap;
  photoWidths = sourceSizes.map(([w, h]) => imageHeight * w / h);
  patternWidth = photoWidths.reduce((sum, w) => sum + w + gap, 0);
  widestPhoto = Math.max(...photoWidths);
  rowOffsets = [0, -imageHeight * .5, -imageHeight * .93];
  horizontalPeriod = patternWidth;
  verticalPeriod = rowStep * images.length * 24;
}

let viewWidth = 0;
let viewHeight = 0;
let cameraX = 235;
let cameraY = 160;
let scheduled = false;
let drawFrame = 0;
let galleryActive = true;
let pointer = null;
let visibleTiles = [];
let inertiaFrame = 0;
let viewerIndex = 0;
let viewerReturnFocus = null;
let viewerSwipe = null;
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let autoFrame = 0;
let autoStopped = false;
let autoLastTime = 0;

function stopAutoDrift() {
  autoStopped = true;
  cancelAnimationFrame(autoFrame);
  autoFrame = 0;
}

function startAutoDrift() {
  if (!galleryActive || autoStopped || autoFrame || document.hidden || motionPreference.matches) return;
  autoLastTime = performance.now();
  const drift = now => {
    autoFrame = 0;
    if (!galleryActive || autoStopped || document.hidden || motionPreference.matches) return;
    const dt = Math.min(40, Math.max(0, now - autoLastTime));
    autoLastTime = now;
    moveBy(dt * .014, 0); // 14 CSS pixels/second; independent of refresh rate.
    autoFrame = requestAnimationFrame(drift);
  };
  autoFrame = requestAnimationFrame(drift);
}

document.addEventListener('pointerdown', stopAutoDrift, { passive:true });
document.addEventListener('wheel', stopAutoDrift, { passive:true });
document.addEventListener('keydown', stopAutoDrift);
document.addEventListener('visibilitychange', () => {
  stopInertia();
  cancelAnimationFrame(autoFrame);
  autoFrame = 0;
  if (!document.hidden) startAutoDrift();
});
motionPreference.addEventListener('change', () => {
  if (motionPreference.matches) { stopInertia(); cancelAnimationFrame(autoFrame); autoFrame = 0; }
  else startAutoDrift();
});

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function requestDraw() {
  if (!galleryActive || scheduled) return;
  scheduled = true;
  drawFrame = requestAnimationFrame(() => {
    scheduled = false;
    drawFrame = 0;
    if (galleryActive) draw();
  });
}

function resize() {
  if (!galleryActive || !window.innerWidth || !window.innerHeight) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  if (viewWidth !== window.innerWidth) {
    const previousHeight = imageHeight || 300;
    measureTiles(window.innerWidth, window.innerHeight);
    cameraX *= imageHeight / previousHeight;
    cameraY *= imageHeight / previousHeight;
  }
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.round(viewWidth * pixelRatio);
  canvas.height = Math.round(viewHeight * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  requestDraw();
}

// One shared surface for all tile edges, rather than unrelated cutouts.
// Upper seams bow up, lower seams bow down, and side seams fan outward.
function surfacePoint(x, y) {
  const dx = x - viewWidth / 2;
  const dy = y - viewHeight / 2;
  const radiusX = Math.max(viewWidth * .6, 220);
  const radiusY = Math.max(viewHeight * .6, 240);
  const bulge = .23 * Math.exp(-((dx / radiusX) ** 2 + (dy / radiusY) ** 2));
  return [x + dx * bulge, y + dy * bulge];
}

function focusAt(centerX, centerY) {
  const radiusX = Math.max(viewWidth * 0.27, 180);
  const radiusY = Math.max(viewHeight * 0.35, 170);
  const dx = (centerX - viewWidth / 2) / radiusX;
  const dy = (centerY - viewHeight / 2) / radiusY;
  return Math.exp(-(dx * dx + dy * dy));
}

function draw() {
  ctx.fillStyle = '#10100f';
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  const tiles = [];
  const firstRow = Math.floor((cameraY - imageHeight * 2) / rowStep) - 1;
  const lastRow = Math.ceil((cameraY + viewHeight + imageHeight * 2) / rowStep) + 1;

  for (let row = firstRow; row <= lastRow; row++) {
    const rowOffset = rowOffsets[modulo(row, rowOffsets.length)];
    const firstCycle = Math.floor((cameraX - rowOffset - widestPhoto) / patternWidth) - 1;
    const lastCycle = Math.ceil((cameraX + viewWidth - rowOffset + widestPhoto) / patternWidth) + 1;

    for (let cycle = firstCycle; cycle <= lastCycle; cycle++) {
      let tileX = cycle * patternWidth + rowOffset - cameraX;
      for (let column = 0; column < images.length; column++) {
        const imageIndex = modulo(row * 3 + column * imageStride, images.length);
        const width = photoWidths[imageIndex];
        const centerX = tileX + width / 2;
        const tileY = row * rowStep - cameraY;
        const centerY = tileY + imageHeight / 2;
        const focus = focusAt(centerX, centerY);
        // Tiny overlap hides antialiasing seams; all corners use the same lens.
        const seam = 3;
        const corners = [[tileX - seam, tileY - seam], [tileX + width + seam, tileY - seam],
          [tileX + width + seam, tileY + imageHeight + seam], [tileX - seam, tileY + imageHeight + seam]]
          .map(([x, y]) => surfacePoint(x, y));
        const drawX = Math.min(...corners.map(point => point[0]));
        const drawY = Math.min(...corners.map(point => point[1]));
        const drawWidth = Math.max(...corners.map(point => point[0])) - drawX;
        const drawHeight = Math.max(...corners.map(point => point[1])) - drawY;

        if (drawX < viewWidth && drawX + drawWidth > 0 &&
            drawY < viewHeight && drawY + drawHeight > 0) {
          tiles.push({ image: images[imageIndex], imageIndex, x: drawX, y: drawY,
            width: drawWidth, height: drawHeight, focus, corners });
        }
        tileX += width + (rowStep - imageHeight);
      }
    }
  }

  // The closest image is painted last and rises over the surrounding tiles.
  tiles.sort((a, b) => a.focus - b.focus);
  for (const tile of tiles) {
    if (!tile.image.getAttribute('src') && tile.image.gallerySource) tile.image.src = tile.image.gallerySource;
  }
  visibleTiles = tiles.filter(tile => tile.image.complete && tile.image.naturalWidth > 0);
  for (const tile of tiles) {
    if (!tile.image.complete || tile.image.naturalWidth === 0) continue;
    const x = tile.x;
    const y = tile.y;
    const w = tile.width;
    const h = tile.height;

    // Crop each photograph into the projected quadrilateral without warping it.
    ctx.save();
    ctx.beginPath();
    tile.corners.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();

    if (tile.focus > 0.15) {
      ctx.shadowColor = `rgba(0, 0, 0, ${0.43 * tile.focus})`;
      ctx.shadowBlur = 10 * tile.focus;
      ctx.shadowOffsetY = 3 * tile.focus;
      ctx.fillStyle = '#10100f';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
    ctx.clip();
    const fit = Math.max(w / tile.image.naturalWidth, h / tile.image.naturalHeight);
    const fittedWidth = tile.image.naturalWidth * fit;
    const fittedHeight = tile.image.naturalHeight * fit;
    ctx.drawImage(tile.image, x + (w - fittedWidth) / 2, y + (h - fittedHeight) / 2, fittedWidth, fittedHeight);
    // Smooth centre light and peripheral shade, without costly canvas filters.
    const light = tile.focus * tile.focus * (3 - 2 * tile.focus);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.6 * (1 - light)})`;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.10 * light})`;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
}

function moveBy(dx, dy) {
  cameraX = modulo(cameraX + dx, horizontalPeriod);
  cameraY = modulo(cameraY + dy, verticalPeriod);
  requestDraw();
}

function stopInertia() {
  if (inertiaFrame) cancelAnimationFrame(inertiaFrame);
  inertiaFrame = 0;
}

function startInertia(vx, vy) {
  if (!galleryActive) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const speed = Math.hypot(vx, vy);
  if (speed < 0.05) return;
  if (speed > 2) {
    vx *= 2 / speed;
    vy *= 2 / speed;
  }
  let lastTime = performance.now();
  const coast = now => {
    const dt = Math.min(32, Math.max(1, now - lastTime));
    lastTime = now;
    moveBy(vx * dt, vy * dt);
    const friction = Math.pow(0.94, dt / 16);
    vx *= friction;
    vy *= friction;
    inertiaFrame = Math.hypot(vx, vy) > 0.025 ? requestAnimationFrame(coast) : 0;
  };
  inertiaFrame = requestAnimationFrame(coast);
}

function hitPhoto(x, y) {
  for (let index = visibleTiles.length - 1; index >= 0; index--) {
    const tile = visibleTiles[index];
    if (tile.corners?.every(([ax, ay], i, corners) => {
      const [bx, by] = corners[(i + 1) % corners.length];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
    })) return tile.imageIndex;
  }
  return null;
}

const largeImages = new Map();
let viewerRequest = 0;
function loadLargeImage(index) {
  const src = viewerSources[index];
  if (!largeImages.has(src)) {
    const large = new Image();
    large.decoding = 'async';
    const ready = new Promise((resolve, reject) => {
      large.onload = async () => {
        try { await large.decode(); resolve(large); }
        catch (error) { reject(error); }
      };
      large.onerror = () => reject(new Error('Large image unavailable'));
    });
    large.src = src;
    largeImages.set(src, { image:large, ready });
    ready.catch(() => largeImages.delete(src));
  }
  return largeImages.get(src);
}
function updateViewer() {
  const item = photoInfo[viewerIndex % photoInfo.length];
  const request = ++viewerRequest;
  const cached = largeImages.get(viewerSources[viewerIndex])?.image;
  viewerImage.src = cached?.complete && cached.naturalWidth ? cached.src : (images[viewerIndex].currentSrc || images[viewerIndex].src);
  viewerImage.alt = sharedPhotos[viewerIndex]?.alt || item.description;
  viewerTitle.textContent = photoTitles[viewerIndex % photoTitles.length];
  viewerCount.textContent = `${String(viewerIndex + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}`;
  loadLargeImage(viewerIndex).ready.then(large => {
    if (request === viewerRequest && galleryActive && !viewer.hidden) viewerImage.src = large.src;
  }).catch(() => { /* Keep the already-loaded photo if high resolution fails. */ });
}

function openViewer(index) {
  stopInertia();
  viewerReturnFocus = document.activeElement;
  viewerIndex = index;
  updateViewer();
  viewer.hidden = false;
  document.getElementById('viewerClose').focus();
}

function closeViewer() {
  viewer.hidden = true;
  viewerReturnFocus?.focus();
}

function stepViewer(direction) {
  viewerIndex = modulo(viewerIndex + direction, images.length);
  updateViewer();
}

document.getElementById('viewerClose').addEventListener('click', closeViewer);
document.getElementById('viewerBackdrop').addEventListener('click', closeViewer);
document.getElementById('viewerPrev').addEventListener('click', () => stepViewer(-1));
document.getElementById('viewerNext').addEventListener('click', () => stepViewer(1));

viewerMedia.addEventListener('pointerdown', event => {
  if (event.target.closest('button')) return;
  viewerSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  viewerMedia.setPointerCapture(event.pointerId);
});
viewerMedia.addEventListener('pointerup', event => {
  if (!viewerSwipe || viewerSwipe.id !== event.pointerId) return;
  const dx = event.clientX - viewerSwipe.x;
  const dy = event.clientY - viewerSwipe.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) stepViewer(dx < 0 ? 1 : -1);
  viewerSwipe = null;
});
viewerMedia.addEventListener('pointercancel', () => { viewerSwipe = null; });
viewerMedia.addEventListener('lostpointercapture', () => { viewerSwipe = null; });

canvas.addEventListener('wheel', event => {
  if (!viewer.hidden) return;
  stopInertia();
  event.preventDefault();
  const horizontal = event.deltaX || (event.shiftKey ? event.deltaY : 0);
  const vertical = event.shiftKey ? 0 : event.deltaY;
  moveBy(horizontal, vertical);
}, { passive: false });

canvas.addEventListener('pointerdown', event => {
  if (!viewer.hidden || (event.pointerType === 'mouse' && event.button !== 0)) return;
  stopInertia();
  pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
    x: event.clientX, y: event.clientY, lastTime: performance.now(), vx: 0, vy: 0, moved: false };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener('pointermove', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = pointer.x - event.clientX;
  const dy = pointer.y - event.clientY;
  const now = performance.now();
  const dt = Math.max(8, now - pointer.lastTime);
  pointer.vx = 0.55 * pointer.vx + 0.45 * (dx / dt);
  pointer.vy = 0.55 * pointer.vy + 0.45 * (dy / dt);
  if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 7) {
    pointer.moved = true;
    canvas.classList.add('is-dragging');
  }
  if (pointer.moved) moveBy(dx, dy);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastTime = now;
});

function finishPointer(event) {
  if (!pointer || pointer.id !== event.pointerId) return;
  const released = pointer;
  pointer = null;
  canvas.classList.remove('is-dragging');
  if (released.moved) {
    if (performance.now() - released.lastTime < 85) startInertia(released.vx, released.vy);
  } else {
    const index = hitPhoto(event.clientX, event.clientY);
    if (index !== null) openViewer(index);
  }
}
canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', () => {
  pointer = null;
  canvas.classList.remove('is-dragging');
});
canvas.addEventListener('lostpointercapture', () => {
  pointer = null;
  canvas.classList.remove('is-dragging');
});

window.addEventListener('keydown', event => {
  if (!viewer.hidden) {
    if (event.key === 'Tab') {
      const controls = [document.getElementById('viewerClose'),
        document.getElementById('viewerPrev'), document.getElementById('viewerNext')];
      const current = controls.indexOf(document.activeElement);
      const next = event.shiftKey ? modulo(current - 1, controls.length) : modulo(current + 1, controls.length);
      controls[next].focus();
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape') closeViewer();
    else if (event.key === 'ArrowLeft') stepViewer(-1);
    else if (event.key === 'ArrowRight') stepViewer(1);
    else return;
    event.preventDefault();
    return;
  }
  const step = event.shiftKey ? 170 : 85;
  if (event.key === 'ArrowLeft') moveBy(-step, 0);
  else if (event.key === 'ArrowRight') moveBy(step, 0);
  else if (event.key === 'ArrowUp') moveBy(0, -step);
  else if (event.key === 'ArrowDown') moveBy(0, step);
  else return;
  event.preventDefault();
});

window.setGalleryActive = active => {
  galleryActive = Boolean(active);
  if (!galleryActive) {
    stopInertia();
    cancelAnimationFrame(autoFrame);
    cancelAnimationFrame(drawFrame);
    autoFrame = drawFrame = 0;
    scheduled = false;
    pointer = viewerSwipe = null;
    canvas.classList.remove('is-dragging');
    viewer.hidden = true;
    viewerRequest++;
  } else {
    resize();
    startAutoDrift();
  }
};
window.addEventListener('resize', resize);
resize();
startAutoDrift();
const intro = document.getElementById('galleryIntro');
if (intro) {
  const playIntro = () => {
    const measure = document.createElement('span');
    measure.textContent = intro.textContent;
    intro.replaceChildren(measure);
    const available = Math.max(1, intro.clientWidth - 16);
    const textWidth = measure.getBoundingClientRect().width;
    if (textWidth > available) {
      intro.style.fontSize = (parseFloat(getComputedStyle(intro).fontSize) * available / textWidth * .97) + 'px';
    }
    intro.classList.add('is-playing');
  };
  if (document.fonts) document.fonts.ready.then(playIntro);
  else playIntro();
  intro.addEventListener('animationend', () => intro.remove(), { once:true });
}
})().catch(error => {
  const message = document.createElement('p');
  message.textContent = 'Không mở được album. Hãy tải lại trang hoặc quay lại thiệp.';
  message.style.cssText = 'position:fixed;inset:35% 16px auto;color:#fffaf0;text-align:center;font:18px/1.6 sans-serif';
  document.body.append(message);
  console.warn('Album:',error);
});
