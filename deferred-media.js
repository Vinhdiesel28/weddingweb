import { prepareImage, albumImageSource } from './image-loading.js?v=sharp-album-v138';

const opening = document.querySelector('#opening');
const slides = [...document.querySelectorAll('.slide')];
const loaded = new WeakSet();
const warmedImages = new WeakSet();
let venuePosterRequested = false;
function warmVenuePoster() {
  if (venuePosterRequested) return;
  const image = document.querySelector('#venue .venue-still[data-src]');
  if (!image) return;
  venuePosterRequested = true;
  warmedImages.add(image);
  image.fetchPriority = 'high';
  prepareImage(image, image.dataset.src);
}
function loadSlide(slide) {
  if (!slide || loaded.has(slide)) return;
  loaded.add(slide);
  slide.classList.add('media-ready');
  slide.querySelectorAll('img[data-src]').forEach(image => {
    if (image.closest('.memory-stamp') && new URLSearchParams(location.search).has('albumDraft')) return;
    if (warmedImages.has(image)) return;
    const source = image.dataset.src;
    if (image.closest('.memory-stamp') && /-640\.webp$/.test(source)) {
      prepareImage(image, albumImageSource(image, {
        thumb:source, mobileSrc:source.replace(/-640\.webp$/, '-1024.webp'), src:source.replace(/-640\.webp$/, '-1920.webp')
      }));
    } else prepareImage(image, source);
  });
  if (slide.id === 'album') document.dispatchEvent(new Event('album-needed'));
}
function sync() {
  if (!opening.hidden && !opening.classList.contains('is-open')) return;
  warmVenuePoster();
  slides.filter(slide => slide.classList.contains('is-current') || slide.classList.contains('is-preview')).forEach(loadSlide);
  // Warm only the next section, not the whole invitation.
  const activeIndex = slides.findIndex(slide => slide.classList.contains('is-current'));
  if (activeIndex >= 0) loadSlide(slides[activeIndex + 1]);
}
const observer = new MutationObserver(sync);
observer.observe(opening, { attributes: true, attributeFilter: ['class', 'hidden'] });
slides.forEach(slide => observer.observe(slide, { attributes: true, attributeFilter: ['class'] }));
document.addEventListener('opening-assets-ready', () => { loadSlide(slides[0]); warmVenuePoster(); }, { once: true });
if (opening.classList.contains('opening-assets-ready')) { loadSlide(slides[0]); warmVenuePoster(); }
sync();
