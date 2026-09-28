const pending = new WeakMap();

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
