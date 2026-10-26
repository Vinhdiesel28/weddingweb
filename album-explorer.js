const trigger = document.querySelector('[data-open-album-explorer]');
const dialog = document.querySelector('#albumExplorer');
const frame = document.querySelector('#albumExplorerFrame');
const closeButton = document.querySelector('#closeAlbumExplorer');
let savedScroll = 0;
let savedStyles;
let openingGallery = false;

trigger.addEventListener('click', async () => {
  if (dialog.open || openingGallery) return;
  openingGallery = true;
  document.dispatchEvent(new Event('album-needed'));
  try { await window.weddingAlbumReady; }
  finally { openingGallery = false; }
  savedScroll = window.scrollY;
  savedStyles = {
    position:document.body.style.position,
    top:document.body.style.top,
    width:document.body.style.width,
    overflow:document.documentElement.style.overflow
  };
  dialog.showModal();
  document.body.style.position = 'fixed';
  document.body.style.top = -savedScroll + 'px';
  document.body.style.width = '100%';
  document.documentElement.style.overflow = 'hidden';
  // Same-origin child can draw these already-loaded image elements directly.
  const outerImages = [...document.querySelectorAll('.album-mosaic .memory-stamp img')];
  const library = window.weddingAlbum || outerImages.map(image => ({thumb:image.dataset.src,src:image.currentSrc || image.src}));
  window.albumExplorerPhotos = library.map((photo,i) => {
    const image = outerImages[i];
    const loaded = image?.complete && image.naturalWidth;
    return {
      image:image?.getAttribute('src') ? image : null,
      src:new URL(image?.getAttribute('src') || photo.mobileSrc || photo.thumb || photo.src, document.baseURI).href,
      fullSrc:new URL(photo.src || photo.mobileSrc || photo.thumb,document.baseURI).href,
      width:loaded ? image.naturalWidth : photo.width,
      height:loaded ? image.naturalHeight : photo.height,
      alt:photo.alt
    };
  });
  if (!frame.getAttribute('src')) frame.src = frame.dataset.src;
  else frame.contentWindow.setGalleryActive?.(true);
  closeButton.focus();
});

closeButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  frame.contentWindow.setGalleryActive?.(false);
  if (savedStyles) {
    Object.assign(document.body.style, {
      position:savedStyles.position, top:savedStyles.top, width:savedStyles.width
    });
    document.documentElement.style.overflow = savedStyles.overflow;
    window.scrollTo(0, savedScroll);
    savedStyles = null;
  }
  trigger.focus({ preventScroll:true });
});

frame.addEventListener('load', () => {
  if (!frame.getAttribute('src')) return;
  frame.contentWindow.setGalleryActive?.(dialog.open);
  const child = frame.contentDocument;
  if (!child) return;
  // Escape first closes the gallery's single-photo viewer; a second Escape
  // returns to the invitation. Bridge Tab at the iframe edges to the host exit.
  child.addEventListener('keydown', event => {
    const photoOpen = child.querySelector('#viewer')?.hidden === false;
    if (event.key === 'Escape' && !photoOpen) {
      event.preventDefault();
      event.stopImmediatePropagation();
      dialog.close();
    } else if (event.key === 'Tab' && !photoOpen) {
      const focusable = [...child.querySelectorAll('canvas, button')].filter(el => el.getClientRects().length);
      const edge = event.shiftKey ? focusable[0] : focusable.at(-1);
      if (child.activeElement === edge) {
        event.preventDefault();
        closeButton.focus();
      }
    }
  }, true);
});
