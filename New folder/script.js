const canvas = document.getElementById('galleryCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const sources = [
  '../album/webp/01-jpg-1024.webp',
  '../album/webp/02-jpg-1024.webp',
  '../album/webp/03-jpg-1024.webp',
  '../album/webp/04-jpg-1024.webp',
  '../album/webp/05-jpg-1024.webp',
  '../album/webp/06-jpg-1024.webp',
  '../album/webp/07-jpg-1024.webp',
  '../album/webp/08-jpg-1024.webp'
];
const viewerSources = sources.map(src => src.replace('1024.webp', '1920.webp'));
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
const sourceSizes = [
  [1024, 684], [1024, 683], [1024, 683], [1024, 684],
  [1024, 684], [819, 1024], [1024, 683], [640, 427]
];
const images = sources.map(src => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = requestDraw;
  image.onerror = requestDraw;
  image.src = src;
  return image;
});

const imageHeight = 300;
const verticalGap = 14;
const horizontalGap = 14;
const rowStep = imageHeight + verticalGap;
const photoWidths = sourceSizes.map(([width, height]) => imageHeight * width / height);
const patternWidth = photoWidths.reduce((sum, width) => sum + width + horizontalGap, 0);
const widestPhoto = Math.max(...photoWidths);
const rowOffsets = [0, -150, -280];
const horizontalPeriod = patternWidth;
const verticalPeriod = rowStep * 24;

let viewWidth = 0;
let viewHeight = 0;
let cameraX = 235;
let cameraY = 160;
let scheduled = false;
let pointer = null;
let visibleTiles = [];
let inertiaFrame = 0;
let viewerIndex = 0;
let viewerReturnFocus = null;
let viewerSwipe = null;

function modulo(value, divisor) {
  return ((value % divisor) + divisor) % divisor;
}

function requestDraw() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    draw();
  });
}

function resize() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.round(viewWidth * pixelRatio);
  canvas.height = Math.round(viewHeight * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  requestDraw();
}

// The row bends through tile positions; each photograph remains a flat rectangle.
function curveAt(centerX) {
  const half = Math.max(viewWidth / 2, 1);
  const distance = Math.min(1, Math.abs((centerX - half) / half));
  const bend = Math.min(32, Math.max(16, viewWidth * 0.025));
  return -bend * (1 - distance * distance);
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
        const imageIndex = modulo(row * 3 + column * 5, images.length);
        const width = photoWidths[imageIndex];
        const centerX = tileX + width / 2;
        const tileY = row * rowStep - cameraY + curveAt(centerX);
        const centerY = tileY + imageHeight / 2;
        const focus = focusAt(centerX, centerY);
        const scale = 1 + 0.14 * focus;
        const drawWidth = width * scale;
        const drawHeight = imageHeight * scale;
        const drawX = centerX - drawWidth / 2;
        const drawY = centerY - drawHeight / 2 - 4 * focus;

        if (drawX < viewWidth && drawX + drawWidth > 0 &&
            drawY < viewHeight && drawY + drawHeight > 0) {
          tiles.push({ image: images[imageIndex], imageIndex, x: drawX, y: drawY,
            width: drawWidth, height: drawHeight, focus });
        }
        tileX += width + horizontalGap;
      }
    }
  }

  // The closest image is painted last and rises over the surrounding tiles.
  tiles.sort((a, b) => a.focus - b.focus);
  visibleTiles = tiles.filter(tile => tile.image.complete && tile.image.naturalWidth > 0);
  for (const tile of tiles) {
    if (!tile.image.complete || tile.image.naturalWidth === 0) continue;
    const normalizedX = Math.max(-1, Math.min(1,
      ((tile.x + tile.width / 2) - viewWidth / 2) / Math.max(viewWidth / 2, 1)
    ));
    const lean = normalizedX * 8;
    const tilt = normalizedX * 6;
    const x = tile.x;
    const y = tile.y;
    const w = tile.width;
    const h = tile.height;

    // A small four-corner cut changes the frame, not the photo's proportions.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 3 + Math.max(lean, 0), y + 2 + Math.max(tilt, 0));
    ctx.lineTo(x + w - 2 + Math.min(lean, 0), y + Math.max(-tilt, 0));
    ctx.lineTo(x + w - 4 - Math.max(lean, 0), y + h - 2 - Math.max(tilt, 0));
    ctx.lineTo(x + 1 - Math.min(lean, 0), y + h - Math.max(-tilt, 0));
    ctx.closePath();

    if (tile.focus > 0.15) {
      ctx.shadowColor = `rgba(0, 0, 0, ${0.43 * tile.focus})`;
      ctx.shadowBlur = 24 * tile.focus;
      ctx.shadowOffsetY = 9 * tile.focus;
      ctx.fillStyle = '#10100f';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    }
    ctx.clip();
    ctx.drawImage(tile.image, x, y, w, h);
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
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const speed = Math.hypot(vx, vy);
  if (speed < 0.05) return;
  if (speed > 1.2) {
    vx *= 1.2 / speed;
    vy *= 1.2 / speed;
  }
  let lastTime = performance.now();
  const coast = now => {
    const dt = Math.min(32, Math.max(1, now - lastTime));
    lastTime = now;
    moveBy(vx * dt, vy * dt);
    const friction = Math.pow(0.84, dt / 16);
    vx *= friction;
    vy *= friction;
    inertiaFrame = Math.hypot(vx, vy) > 0.025 ? requestAnimationFrame(coast) : 0;
  };
  inertiaFrame = requestAnimationFrame(coast);
}

function hitPhoto(x, y) {
  for (let index = visibleTiles.length - 1; index >= 0; index--) {
    const tile = visibleTiles[index];
    if (x >= tile.x && x <= tile.x + tile.width &&
        y >= tile.y && y <= tile.y + tile.height) return tile.imageIndex;
  }
  return null;
}

function updateViewer() {
  const item = photoInfo[viewerIndex];
  viewerImage.src = viewerSources[viewerIndex];
  viewerImage.alt = item.description;
  viewerTitle.textContent = photoTitles[viewerIndex % photoTitles.length];
  viewerCount.textContent = `${String(viewerIndex + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}`;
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

window.addEventListener('resize', resize);
resize();
