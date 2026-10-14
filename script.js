import { Gesture, consumeScroll, verticalPose, IntentQueue } from "./slide-navigation.js?v=92";
import { prepareImage, albumImageSource } from "./image-loading.js?v=sharp-album-v138";
const $ = selector => document.querySelector(selector);
const slides = [...document.querySelectorAll(".slide")];
const deck = $(".deck");
deck.setAttribute('aria-label', 'Thiệp cưới gồm ' + slides.length + ' phần');
slides.forEach((slide, i) => slide.setAttribute('aria-label', (i + 1) + ' trên ' + slides.length + ': ' + slide.dataset.title));
const slideContents = slides.map(slide => slide.querySelector("[data-scroll]"));
const continuousFlow = true;
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
let flowInitialized = false;
const intentQueue = new IntentQueue();
let visualProgress = 0;
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const mobileVideoLayout = matchMedia("(max-width: 720px)");
const opening = $("#opening");
const introVideo = $("#introVideo");
const slideVideos = [...document.querySelectorAll("[data-slide-video]")];
slideVideos.forEach(video => {
  const reveal = () => video.classList.add('has-video-frame');
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
  else video.addEventListener('playing', reveal, { once: true });
});
function syncSlideVideos() {
  slideVideos.forEach(video => {
    const slide = video.closest('.slide');
    const rect = slide.getBoundingClientRect();
    const visible = opening.hidden && !document.hidden && rect.top < innerHeight && rect.bottom > 0;
    const previous = slides[slides.indexOf(slide) - 1];
    const near = opening.hidden && (previous?.classList.contains('is-current') || (rect.top < innerHeight + 400 && rect.bottom > 0));
    if (near && !motionPreference.matches && !navigator.connection?.saveData && !video.getAttribute('src')) {
      video.preload = 'auto';
      video.src = video.dataset.src;
      video.load();
    }
    if (!visible || motionPreference.matches || navigator.connection?.saveData) { if (!video.paused) video.pause(); return; }
    if (!video.getAttribute("src")) video.src = video.dataset.src;
    video.muted = true;
    if (video.paused) video.play().catch(() => {}); // Keep the poster if mobile autoplay is unavailable.
  });
}
const weddingMusic = $("#weddingMusic");
let musicContext = null;
let musicGain = null;
function startWeddingMusic() {
  // Called synchronously from the opening click to satisfy mobile autoplay rules.
  weddingMusic.volume = musicGain ? 1 : .25;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (AudioContextClass && !musicContext) {
    try {
      musicContext = new AudioContextClass();
      const source = musicContext.createMediaElementSource(weddingMusic);
      musicGain = musicContext.createGain();
      musicGain.gain.value = .25;
      source.connect(musicGain).connect(musicContext.destination);
      weddingMusic.volume = 1; // GainNode also controls volume on iOS.
    } catch { /* Native audio remains the fallback when Web Audio is unavailable. */ }
  }
  musicContext?.resume().catch(() => {});
  weddingMusic.play().catch(() => {
    // Retry only on another deliberate interaction, never via an autoplay timer.
    document.addEventListener("pointerup", startWeddingMusic, { once: true });
  });
}
let index = Math.max(0, slides.findIndex(slide => "#" + slide.id === location.hash));
let ready = false, busy = false, preview = index, frame = 0, wheelTimer = 0;
let wheelDistance = 0, lastWheel = 0, wheelDirection = 0, wheelConsumed = false, wheelNative = false;
let drag = null, suppressClickUntil = 0;
let followFrame = 0, followGoal = 0, followTime = 0;
let layoutWidth = innerWidth;
let settlingTarget = null;
const gesture = new Gesture(slides.length);
// Opt-in, local-only input trace for reproducing Chrome Device Mode issues.
const swipeDebug = new URLSearchParams(location.search).get("debug") === "swipe";
const swipeTrace = [];
let swipeHud = null;
if (swipeDebug) {
  swipeHud = document.createElement("pre");
  swipeHud.id = "swipe-debug";
  swipeHud.setAttribute("aria-live", "off");
  document.body.append(swipeHud);
}
function traceSwipe(message, moving = false) {
  if (!swipeHud) return;
  if (moving && swipeTrace.at(-1)?.startsWith("Kéo:")) swipeTrace.pop();
  swipeTrace.push(message);
  if (swipeTrace.length > 5) swipeTrace.shift();
  swipeHud.textContent = "KIỂM TRA VUỐT · bản V1 · " + innerWidth + "×" + innerHeight + "\n" + swipeTrace.join("\n");
}
traceSwipe("Chờ thao tác: kéo trong trang rồi thả.");
const editable = target => !!target.closest("input,textarea,select,[contenteditable]");
const interactive = target => !!target.closest("button,a,input,textarea,select,label,[contenteditable]");
function activate(next, focus = false) {
  if (continuousFlow) {
    index = next;
    preview = next;
    if (!flowInitialized) {
      slides.forEach(slide => { slide.inert = false; slide.setAttribute('aria-hidden', 'false'); });
      flowInitialized = true;
    }
    slides.forEach((slide, i) => slide.classList.toggle('is-current', i === next));
    slides[next].classList.add('is-active');
    $('#slideAnnouncement').textContent = (next + 1) + ' / ' + slides.length + ' — ' + slides[next].dataset.title;
    syncSlideVideos();
    if (focus) slides[next].focus({ preventScroll:true });
    return;
  }
  cancelAnimationFrame(followFrame); followFrame = 0;
  index = next; preview = next; visualProgress = 0; gesture.reset(index);
  slides.forEach((slide, i) => {
    slide.classList.toggle("is-active", i === index);
    slide.classList.remove("is-preview");
    slide.inert = continuousFlow ? false : i !== index;
    slide.setAttribute("aria-hidden", continuousFlow ? "false" : String(i !== index));
    slide.style.opacity = ""; slide.style.transform = ""; slide.style.borderRadius = ""; slide.style.clipPath = "";
    slideContents[i].style.transform = ""; slideContents[i].style.opacity = "";
  });
  deck.classList.remove("is-moving");
  $("#slideAnnouncement").textContent = (index + 1) + " / " + slides.length + " — " + slides[index].dataset.title;
  syncSlideVideos();
  history.replaceState(null, "", location.pathname + location.search + "#" + slides[index].id);
  if (focus) slides[index].focus({ preventScroll: true });
}
function paint(target, progress, direction) {
  if (preview !== index && preview !== target) {
    slides[preview].classList.remove("is-preview");
    slides[preview].style.cssText = "";
    slideContents[preview].style.transform = ""; slideContents[preview].style.opacity = "";
  }
  preview = target;
  if (target === index) return;
  deck.classList.add("is-moving");
  slides[target].classList.add("is-preview");
  visualProgress = progress;
  const pose = verticalPose(motionPreference.matches ? 0 : progress, direction);
  slides[index].style.opacity = "1";
  slides[target].style.opacity = "1";
  slides[index].style.transform = "translate3d(0," + pose.outgoingY + "%,0)";
  slides[target].style.transform = "none";
  slides[target].style.clipPath = pose.clip;
  slideContents[target].style.transform = "translate3d(0," + pose.contentY + "px,0)";
  slideContents[target].style.opacity = String(pose.contentOpacity);
}
function move(distance, model = gesture) {
  const state = model.move(distance);
  if (busy) return;
  if (state.target === index) {
    if (preview !== index) activate(index);
    return;
  }
  if (preview !== state.target) {
    cancelAnimationFrame(followFrame); followFrame = 0;
    paint(state.target, 0, state.direction);
  }
  followGoal = state.progress;
  if (motionPreference.matches) { paint(state.target, followGoal, state.direction); return; }
  if (followFrame) return;
  followTime = performance.now();
  function follow(now) {
    const current = visualProgress;
    const dt = Math.min(40, now - followTime); followTime = now;
    const next = current + (followGoal - current) * (1 - Math.exp(-dt / 32));
    paint(preview, next, Math.sign(preview - index));
    if (Math.abs(next - followGoal) > .001) followFrame = requestAnimationFrame(follow);
    else { paint(preview, followGoal, Math.sign(preview - index)); followFrame = 0; }
  }
  followFrame = requestAnimationFrame(follow);
}
function settle(target, focus = false) {
  if (busy) return;
  cancelAnimationFrame(followFrame); followFrame = 0;
  const candidate = preview;
  if (candidate === index && target === index) { activate(index); return; }
  busy = true; settlingTarget = target;
  const start = visualProgress;
  const commit = target !== index;
  const direction = Math.sign(candidate - index);
  let previousTime = performance.now(), elapsed = 0, speed = 1;
  const duration = motionPreference.matches ? 0 : commit ? Math.max(180, 420 * (1 - start)) : 200;
  function tick(now) {
    const dt = Math.min(48, now - previousTime); previousTime = now;
    // A fresh queued gesture gently accelerates the landing instead of snapping
    // to its end or making the visitor wait through another full animation.
    const desiredSpeed = intentQueue.pending ? 2.2 : 1;
    speed += (desiredSpeed - speed) * (1 - Math.exp(-dt / 70));
    elapsed += dt * speed;
    const t = duration ? Math.min(1, elapsed / duration) : 1;
    const ease = 1 - Math.pow(1 - t, 3);
    paint(candidate, start + ((commit ? 1 : 0) - start) * ease, direction);
    if (t < 1) frame = requestAnimationFrame(tick);
    else {
      busy = false; settlingTarget = null;
      // The wheel burst can outlast this animation (trackpad momentum).
      // Only a fresh burst may unlock it, not the animation finishing.
      wheelDistance = 0;
      activate(target, focus);
      drainIntent();
    }
  }
  frame = requestAnimationFrame(tick);
}
function drainIntent() {
  if (busy || drag) return;
  const intent = intentQueue.take();
  if (!intent) return;
  go(intent.target ?? index + intent.direction, intent.focus);
}
function go(target, focus = true) {
  if (!ready || document.querySelector("dialog[open]")) return;
  if (busy) { intentQueue.put({ target, focus }); return; }
  if (drag) return;
  clearTimeout(wheelTimer); wheelDistance = 0; wheelConsumed = true;
  target = Math.max(0, Math.min(slides.length - 1, target));
  if (target === index) return;
  paint(target, 0, Math.sign(target - index)); settle(target, focus);
}
function canScroll(target, direction) {
  const scroller = target.closest("[data-scroll]");
  // Decorative overflow (Welcome parallax) cannot consume native wheel input.
  if (!scroller || ['hidden', 'clip'].includes(getComputedStyle(scroller).overflowY)) return false;
  return scroller && (direction > 0
    ? scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2
    : scroller.scrollTop > 2);
}
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => {
  const target = Math.max(0, Math.min(slides.length - 1, +button.dataset.go));
  if (continuousFlow) slides[target].scrollIntoView({ behavior: motionPreference.matches ? "auto" : "smooth", block: "start" });
  else go(target);
}));
deck.addEventListener("wheel", event => {
  if (continuousFlow) return;
  traceSwipe("Kéo: bánh xe " + Math.round(event.deltaY) + "px · tổng " + Math.round(wheelDistance) + "/360 · khóa " + busy, true);
  if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || editable(event.target)) return;
  const now = performance.now();
  const direction = Math.sign(event.deltaY);
  if (!direction) return;
  const fresh = now - lastWheel > 320 || direction !== wheelDirection;
  lastWheel = now;
  wheelDirection = direction;
  if (fresh) {
    clearTimeout(wheelTimer);
    wheelConsumed = false; wheelNative = canScroll(event.target, direction); wheelDistance = 0;
  }
  if (wheelNative) {
    if (canScroll(event.target, direction)) return;
    // Reaching the top/bottom of a long section must hand control back
    // to page navigation, even when the wheel gesture is still continuing.
    wheelNative = false;
    wheelDistance = 0;
  }
  event.preventDefault();
  if (!ready || document.querySelector("dialog[open]") || drag) return;
  if (wheelConsumed) return;
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
  gesture.threshold = 360; gesture.index = index;
  wheelDistance += Math.max(-120, Math.min(120, delta));
  if (busy) {
    if (Math.abs(wheelDistance) >= 360) {
      intentQueue.put({ direction: Math.sign(wheelDistance), focus: true });
      wheelConsumed = true; wheelDistance = 0;
    }
    return;
  }
  move(wheelDistance);
  clearTimeout(wheelTimer);
  if (gesture.release() !== index) {
    wheelConsumed = true; settle(gesture.release(), true); wheelDistance = 0;
  } else wheelTimer = setTimeout(() => { settle(index); wheelDistance = 0; }, 300);
}, { passive: false });
function begin(event) {
  if (!ready || document.querySelector("dialog[open]") || editable(event.target)) {
    traceSwipe("Không nhận: intro/hộp thoại/ô nhập liệu"); return;
  }
  // Keep an independent gesture while an earlier transition finishes.
  const model = new Gesture(slides.length, event.pointerType === 'touch' ? innerHeight * .5 : Math.max(78, Math.min(135, innerHeight * .15)));
  model.reset(busy ? settlingTarget : index);
  model.track(0, performance.now());
  clearTimeout(wheelTimer);

  drag = {
    x: event.clientX, y: event.clientY, lastY: event.clientY, model,
    target: slideContents[model.index], pointerId: event.pointerId, pointerType: event.pointerType,
    scroller: slideContents[model.index], mode: null, distance: 0
  };
  traceSwipe("Bắt đầu: " + event.pointerType + " · trang " + (model.index + 1) + " · ngưỡng " + Math.round(model.threshold) + "px · touch=" + getComputedStyle(drag.scroller).touchAction);
}
function dragging(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.x, dy = drag.y - event.clientY;
  if (!drag.mode) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    if (Math.abs(dx) > Math.abs(dy)) { drag.mode = "horizontal"; traceSwipe("Đang kéo ngang, không chuyển trang"); return; }
    drag.mode = drag.pointerType !== "mouse" && canScroll(drag.target, Math.sign(dy)) ? "scroll" : "deck";
    // Capture only after movement so tapping photos, links and form labels still works.
    deck.setPointerCapture(event.pointerId);
  }
  if (drag.mode === "horizontal") return;
  if (event.cancelable) event.preventDefault();
  let delta = drag.lastY - event.clientY;
  drag.lastY = event.clientY;
  if (drag.mode === "scroll") {
    const scroller = drag.scroller;
    const result = consumeScroll(scroller.scrollTop, Math.max(0, scroller.scrollHeight - scroller.clientHeight), delta);
    scroller.scrollTop = result.top;
    traceSwipe("Kéo: cuộn nội dung " + Math.round(result.top) + "/" + (scroller.scrollHeight - scroller.clientHeight), true);
    delta = result.remainder;
    if (Math.abs(delta) < .5) return;
    // Continue the same swipe into page navigation after content reaches its edge.
    drag.mode = "deck";
  }
  drag.distance += delta;
  drag.model.track(drag.distance, performance.now());
  traceSwipe("Kéo: " + Math.round(drag.distance) + "/" + Math.round(drag.model.threshold) + "px · " + drag.pointerType, true);
  move(drag.distance, drag.model);
}
function end(cancelled = false) {
  if (!drag) return;
  const finished = drag; drag = null;
  traceSwipe((cancelled ? "HỦY" : "Thả") + ": " + Math.round(finished.distance) + "px · " + finished.mode + " · " + (finished.model.release() === finished.model.index ? "giữ trang" : "sang trang " + (finished.model.release() + 1)));
  if (deck.hasPointerCapture(finished.pointerId)) deck.releasePointerCapture(finished.pointerId);
  if (finished.mode === "deck" || finished.mode === "scroll") suppressClickUntil = performance.now() + 400;
  if (finished.mode === "deck") {
    const target = finished.pointerType === 'touch' ? finished.model.releaseFlick(performance.now()) : finished.model.release();
    if (busy) {
      if (!cancelled && target !== finished.model.index) intentQueue.put({ direction: Math.sign(target - finished.model.index), focus: true });
    } else {
      if (preview === index && !cancelled && target !== index) paint(target, 0, Math.sign(target - index));
      settle(cancelled ? index : target, true);
    }
  }
  drainIntent();
}
deck.addEventListener("click", event => {
  if (performance.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
}, true);
// A single Pointer Events pipeline for mouse, touch and pen. CSS reserves vertical
// movement before the gesture starts, so native panning cannot cancel the swipe.
deck.addEventListener("pointerdown", event => {
  if (continuousFlow) return;
  if (!event.isPrimary) { end(true); return; }
  if (event.pointerType === "mouse" && event.button !== 0) return;
  begin(event);
  if (drag && event.pointerType === "mouse" && !interactive(event.target)) event.preventDefault();
});
document.addEventListener("pointermove", dragging, { passive: false });
document.addEventListener("pointerup", event => { if (drag?.pointerId === event.pointerId) end(); });
document.addEventListener("pointercancel", event => {
  if (drag?.pointerId === event.pointerId) { traceSwipe("Trình duyệt gửi pointercancel"); end(true); }
});
deck.addEventListener("lostpointercapture", event => {
  // Touch starts with implicit capture on the tapped child. Transferring that
  // capture to the deck bubbles a child loss event; it must not cancel the drag.
  if (event.target === deck && drag?.pointerId === event.pointerId) { traceSwipe("Mất quyền bắt pointer của trang"); end(true); }
});
window.addEventListener("blur", () => end(true));
deck.addEventListener("dragstart", event => { if (!continuousFlow) event.preventDefault(); });
document.addEventListener("keydown", event => {
  if (continuousFlow) return;
  if (!ready || document.querySelector("dialog[open]") || interactive(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = ["ArrowDown", "PageDown", " "].includes(event.key) ? 1 : ["ArrowUp", "PageUp"].includes(event.key) ? -1 : 0;
  if (direction && canScroll(slides[index].querySelector("[data-scroll]"), direction)) return;
  if (direction || ["Home", "End"].includes(event.key)) {
    event.preventDefault(); go(event.key === "Home" ? 0 : event.key === "End" ? 4 : index + direction);
  }
});
window.addEventListener("resize", () => {
  if (continuousFlow) return;
  // Mobile address-bar/keyboard height changes must not cancel a live swipe.
  if (innerWidth === layoutWidth) return;
  layoutWidth = innerWidth;
  cancelAnimationFrame(frame); clearTimeout(wheelTimer); intentQueue.clear(); drag = null; busy = false; settlingTarget = null; activate(index);
});
let continuousSectionFrame = 0;
function syncContinuousSection() {
  continuousSectionFrame = 0;
  if (!continuousFlow || !ready || document.querySelector("dialog[open]")) return;
  syncSlideVideos();
  const marker = Math.min(innerHeight - 1, Math.max(1, innerHeight * .42));
  const next = slides.findIndex(slide => {
    const rect = slide.getBoundingClientRect();
    return rect.top <= marker && rect.bottom > marker;
  });
  if (next >= 0 && next !== index) activate(next);
}
if (continuousFlow) {
  window.addEventListener("scroll", () => {
    if (!continuousSectionFrame) continuousSectionFrame = requestAnimationFrame(syncContinuousSection);
  }, { passive: true });
  window.addEventListener("resize", () => {
    if (!continuousSectionFrame) continuousSectionFrame = requestAnimationFrame(syncContinuousSection);
  });
}
function syncIntroVideo() {
  if (!opening.classList.contains('is-opening') || opening.hidden || document.hidden || motionPreference.matches || navigator.connection?.saveData) { introVideo.pause(); return; }
  const source = mobileVideoLayout.matches ? introVideo.dataset.mobileSrc : introVideo.dataset.src;
  if (introVideo.getAttribute("src") !== source) introVideo.src = source;
  introVideo.muted = true; introVideo.play().catch(() => {});
}
document.addEventListener("visibilitychange", syncIntroVideo);
document.addEventListener("visibilitychange", syncSlideVideos);
motionPreference.addEventListener("change", syncSlideVideos);
mobileVideoLayout.addEventListener("change", syncIntroVideo);
motionPreference.addEventListener("change", syncIntroVideo);
function revealPage() {
  ready = true; opening.classList.add("is-open");
  $("#presentation").inert = false;
  document.body.classList.remove("is-locked"); document.body.classList.add("is-ready");
  try { sessionStorage.setItem("invitationOpened", "true"); } catch {}
  setTimeout(() => {
    opening.hidden = true;
    introVideo.pause();
    syncSlideVideos();
    slides[index].focus({ preventScroll: true });
  }, motionPreference.matches ? 0 : 920);
}
$("#openInvitation").addEventListener("click", async () => {
  if ($("#openInvitation").disabled) return;
  $("#openInvitation").disabled = true;
  startWeddingMusic();
  // Assets decode before reveal; do not block entry on a slow image.
  activate(0);
  opening.classList.add("is-opening");
  syncIntroVideo();
  await new Promise(resolve => setTimeout(resolve, 500));
  revealPage();
});
activate(index);
let opened = false;
try { opened = sessionStorage.getItem("invitationOpened") === "true"; } catch {}
if (opened && !new URLSearchParams(location.search).has("intro")) revealPage(); else syncIntroVideo();

let photos = [...document.querySelectorAll("[data-photo] img")].map(image => ({ src: image.dataset.src || image.src, alt: image.alt }));
document.querySelectorAll(".hero-background[src], .memory-stamp img[src]").forEach(image => prepareImage(image));
const albumLoaded = (async () => {
  await new Promise(resolve => document.addEventListener('album-needed', resolve, { once: true }));
  try {
    let library = null;
    const sources = location.hostname?.endsWith('github.io') ? ['album/manifest.json'] : ['/api/album', 'album/manifest.json'];
    for (const source of sources) {
      try {
        const response = await fetch(source);
        if (!response.ok) continue;
        const candidate = await response.json();
        if (Array.isArray(candidate)) { library = candidate; break; }
      } catch {}
    }
    if (!library) return;
    photos = library.slice(0, 8);
    document.querySelectorAll('.album-mosaic [data-photo]').forEach((button, i) => {
      button.hidden = !photos.length;
      if (!photos.length) return;
      const n = i % photos.length, photo = photos[n];
      button.dataset.photo = String(n);
      button.setAttribute('aria-label', 'Xem ảnh: ' + photo.alt);
      const img = button.querySelector('img'); img.alt = photo.alt; prepareImage(img, albumImageSource(img, photo));
    });
    const openButton = $('.album-view-hint');
    openButton.disabled = !photos.length;
    if (!photos.length) openButton.textContent = 'Thêm ảnh vào thư mục album';
  } catch { /* An older/offline server keeps the existing sample album usable. */ }
})();
let photoIndex = 0;
let depthViewer = null, photoSession = 0;
// Warm local libraries only when Album is near, never during envelope loading.
document.addEventListener('album-needed', () => {
  import('./demo6-gallery.js?v=86').then(module => module.warmDemo6()).catch(() => {});
}, { once: true });
const photoDialog = $("#photoDialog");
let photoControlsTimer;
function revealPhotoControls() {
  clearTimeout(photoControlsTimer);
  photoDialog.classList.remove('controls-hidden');
  photoControlsTimer = setTimeout(() => {
    if (photoDialog.open) photoDialog.classList.add('controls-hidden');
  }, 2500);
}
photoDialog.addEventListener('pointerdown', revealPhotoControls);
photoDialog.addEventListener('keydown', revealPhotoControls);
photoDialog.addEventListener('focusin', revealPhotoControls);
function showPhoto(i) {
  if (!photos.length) return;
  photoIndex = (i + photos.length) % photos.length;
  $("#largePhoto").src = mobileVideoLayout.matches ? (photos[photoIndex].mobileSrc || photos[photoIndex].src) : photos[photoIndex].src;
  $("#largePhoto").alt = photos[photoIndex].alt;
  $("#photoCaption").textContent = photos[photoIndex].alt;
  $("#photoCount").textContent = (photoIndex + 1) + " / " + photos.length;
}
document.querySelectorAll("[data-photo]").forEach(button => button.addEventListener("click", async () => {
  await albumLoaded;
  if (!photos.length) return;
  showPhoto(+button.dataset.photo); photoDialog.showModal();
  revealPhotoControls();
  photoDialog.classList.add('demo6-viewer', 'demo6-loading');
  photoDialog.querySelector('.depth-hint').textContent = 'Chạm để hiện nút · Vuốt ngang để chuyển ảnh · Esc để đóng';
  const session = ++photoSession;
  try {
    const { warmDemo6 } = await import('./demo6-gallery.js?v=86');
    const { createDemo6 } = await warmDemo6();
    if (session !== photoSession || !photoDialog.open) return;
    depthViewer = createDemo6({ dialog: photoDialog, photos, initial: photoIndex, onChange: showPhoto });
  } catch (error) {
    // The ordinary image viewer stays usable if WebGL or the module is unavailable.
    photoDialog.classList.add('depth-fallback');
    photoDialog.classList.remove('demo6-loading');
    console.warn('Depth viewer unavailable; using the photo viewer.', error);
  }
}));
photoDialog.addEventListener('close', () => {
  clearTimeout(photoControlsTimer);
  photoDialog.classList.remove('controls-hidden');
  photoSession++; depthViewer?.dispose(); depthViewer = null; photoDialog.classList.remove('depth-fallback', 'demo6-ready', 'demo6-loading');
});
photoDialog.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const direction = event.key === 'ArrowLeft' ? -1 : 1;
  if (depthViewer?.alive) depthViewer.go(direction); else showPhoto(photoIndex + direction);
});
$("#previousPhoto").addEventListener("click", () => depthViewer?.alive ? depthViewer.go(-1) : showPhoto(photoIndex - 1));
$("#nextPhoto").addEventListener("click", () => depthViewer?.alive ? depthViewer.go(1) : showPhoto(photoIndex + 1));
document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => document.getElementById(button.dataset.close).close()));
const rsvpEndpoint = "https://script.google.com/macros/s/AKfycbwEhrSjdu_WBvdB24Q9ziQUxF0k0tmdR7gD9WuoAQ8MehRa5CNYJTfSi1_FhXF0_ghH/exec";
$("#rsvpForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!event.target.reportValidity()) return;
  const response = { ...Object.fromEntries(new FormData(event.target)), savedAt: new Date().toISOString() };
  const status = $("#formStatus");
  const submitButton = event.target.querySelector("button[type=submit]");
  submitButton.disabled = true;
  status.textContent = "Đang gửi lời hồi đáp...";
  try {
    localStorage.setItem("minh-an-rsvp", JSON.stringify(response));
    await fetch(rsvpEndpoint, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(response)
    });
    status.textContent = "Đã gửi lời hồi đáp. Cảm ơn bạn!";
    event.target.reset();
  } catch {
    status.textContent = "Chưa gửi được. Vui lòng thử lại sau ít phút.";
  } finally {
    submitButton.disabled = false;
  }
});
