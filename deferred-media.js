import { prepareImage } from './image-loading.js';

const opening = document.querySelector('#opening');
const slides = [...document.querySelectorAll('.slide')];
const loaded = new WeakSet();
let venuePosterRequested = false;
function warmVenuePoster() {
  if (venuePosterRequested) return;
  const video = document.querySelector('#venue video[data-poster]');
  if (!video) return;
  venuePosterRequested = true;
  video.poster = video.dataset.poster;
  video.parentElement.style.backgroundImage = `url("${video.dataset.poster}")`;
  const poster = new Image();
  poster.decoding = 'async';
  poster.src = video.dataset.poster;
  poster.decode?.().catch(() => {});
}
function loadSlide(slide) {
  if (!slide || loaded.has(slide)) return;
  loaded.add(slide);
  slide.classList.add('media-ready');
  slide.querySelectorAll('img[data-src]').forEach(image => prepareImage(image, image.dataset.src));
  slide.querySelectorAll('video[data-poster]').forEach(video => {
    video.poster = video.dataset.poster;
    video.parentElement.style.backgroundImage = `url("${video.dataset.poster}")`;
  });
  if (slide.id === 'album') document.dispatchEvent(new Event('album-needed'));
}
function sync() {
  if (!opening.hidden && !opening.classList.contains('is-open')) return;
  warmVenuePoster();
  slides.filter(slide => slide.classList.contains('is-active') || slide.classList.contains('is-preview')).forEach(loadSlide);
  // Warm only the next slide; do not start its video or preload the whole deck.
  const activeIndex = slides.findIndex(slide => slide.classList.contains('is-active'));
  if (activeIndex >= 0) loadSlide(slides[activeIndex + 1]);
}
const observer = new MutationObserver(sync);
observer.observe(opening, { attributes: true, attributeFilter: ['class', 'hidden'] });
slides.forEach(slide => observer.observe(slide, { attributes: true, attributeFilter: ['class'] }));
document.addEventListener('opening-assets-ready', () => { loadSlide(slides[0]); warmVenuePoster(); }, { once: true });
if (opening.classList.contains('opening-assets-ready')) { loadSlide(slides[0]); warmVenuePoster(); }
sync();
