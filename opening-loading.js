const opening = document.querySelector('#opening');
const button = document.querySelector('#openInvitation');
if (opening && button) {
  const images = [...opening.querySelectorAll('img')];
  const loader = opening.querySelector('.opening-loader');
  const ready = images.map(async image => {
    try {
      await image.decode();
      if (!image.naturalWidth) throw new Error('Image unavailable');
      image.classList.add('opening-image-ready');
    } catch {
      image.classList.add('opening-image-failed');
    }
  });
  for (const source of ['assets/webp/wax-seal.webp', 'assets/webp/intro-poster.webp']) {
    const image = new Image();
    image.src = source;
    ready.push(image.decode().catch(() => {}));
  }
  let revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    clearTimeout(timeout);
    opening.classList.add('opening-assets-ready');
    opening.querySelector('.opening-loader').hidden = true;
    button.disabled = false;
    document.dispatchEvent(new Event('opening-assets-ready'));
  }
  // Never automatically expose half-loaded artwork on a slow connection.
  const timeout = setTimeout(() => {
    loader.querySelector('small').textContent = 'Mạng hơi chậm, mình chờ ảnh thêm một chút nhé…';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.textContent = 'Bỏ qua phần mở thư';
    skip.addEventListener('click', () => {
      button.style.visibility = 'hidden';
      reveal();
      button.click();
    }, { once: true });
    loader.append(skip);
  }, 12000);
  Promise.allSettled(ready).then(reveal);
}
