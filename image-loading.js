const pending = new WeakMap();

// Account for the extra source pixels needed when a landscape photo is cropped
// into a tall album tile, as well as high-density phone and desktop displays.
export function albumImageSource(image, photo) {
  const box = image.parentElement.getBoundingClientRect();
  const aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1.5;
  const needed = Math.max(box.width, box.height * aspect) * (window.devicePixelRatio || 1);
  if (needed > 1024) return photo.src || photo.mobileSrc || photo.thumb;
  if (needed > 640) return photo.mobileSrc || photo.src || photo.thumb;
  return photo.thumb || photo.mobileSrc || photo.src;
}

// Each source owns its listeners and decode result; obsolete loads cannot reveal it.
export function prepareImage(image, source) {
  pending.get(image)?.();
  let cancelled = false;
  const host = image.parentElement;
  const cleanup = () => {
    image.removeEventListener('load', loaded);
    image.removeEventListener('error', failed);
  };
  const cancel = () => { cancelled = true; cleanup(); };
  const failed = () => {
    if (cancelled) return;
    cleanup();
    image.classList.remove('is-loaded');
    host?.classList.add('image-failed');
  };
  const loaded = async () => {
    try {
      if (typeof image.decode === 'function') await image.decode();
      if (cancelled) return;
      if (!image.naturalWidth) return failed();
      cleanup();
      image.classList.add('is-loaded');
    } catch { failed(); }
  };
  pending.set(image, cancel);
  image.classList.remove('is-loaded');
  host?.classList.remove('image-failed');
  // Hide immediately, including when replacing an image during its fade-in.
  image.style.transition = 'none';
  void image.offsetWidth;
  image.style.transition = '';
  image.addEventListener('load', loaded);
  image.addEventListener('error', failed);
  if (source !== undefined) image.src = source;
  if (image.complete) {
    if (image.naturalWidth) void loaded();
    else failed();
  }
}
