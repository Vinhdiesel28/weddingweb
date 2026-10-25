const trigger = document.querySelector('[data-open-album-explorer]');
const dialog = document.querySelector('#albumExplorer');
const frame = document.querySelector('#albumExplorerFrame');
const closeButton = document.querySelector('#closeAlbumExplorer');
let savedScroll = 0;
let savedStyles;

trigger.addEventListener('click', () => {
  if (dialog.open) return;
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
  // Load only on demand; unloading on close stops canvas work and releases images.
  frame.src = frame.dataset.src;
  closeButton.focus();
});

closeButton.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  frame.removeAttribute('src');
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
  if (!dialog.open || !frame.getAttribute('src')) return;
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
