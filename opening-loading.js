const opening = document.querySelector('#opening');
const button = document.querySelector('#openInvitation');
if (opening && button) {
  const images = [...opening.querySelectorAll('img')];
  const ready = images.map(async image => {
    try {
      await image.decode();
      if (!image.naturalWidth) throw new Error('Image unavailable');
      image.classList.add('opening-image-ready');
    } catch {
      image.classList.add('opening-image-failed');
    }
  });
  let revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    clearTimeout(timeout);
    opening.classList.add('opening-assets-ready');
    opening.querySelector('.opening-loader').hidden = true;
    button.disabled = false;
  }
  // Keep entry usable even on an interrupted connection.
  const timeout = setTimeout(reveal, 12000);
  Promise.allSettled(ready).then(reveal);
}
