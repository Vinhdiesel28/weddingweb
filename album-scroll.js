const scroller = document.querySelector('#album [data-scroll]');
const verse = document.querySelector('.album-verse');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const iosDevice = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const appUserAgent = /FBAN|FBAV|FB_IAB|Messenger/i.test(navigator.userAgent);
const standaloneBrowser = /Version\/[\d.]+.*Safari\/|CriOS\/|FxiOS\/|EdgiOS\//i.test(navigator.userAgent);
const messengerBrowser = iosDevice && (appUserAgent || !standaloneBrowser);
document.documentElement.classList.toggle('ios-messenger', messengerBrowser);
let appViewportWidth = window.innerWidth;
function freezeAppViewport() {
  document.documentElement.style.setProperty('--album-app-height', window.innerHeight + 'px');
}
if (messengerBrowser) freezeAppViewport();
if (scroller && verse) {
  const lines = verse.innerHTML.split(/<br\s*\/?\s*>/i).map(text => {
    const line = document.createElement('span');
    line.className = 'album-line';
    line.textContent = text;
    return line;
  });
  verse.replaceChildren(...lines);
  const images = [...scroller.querySelectorAll('.memory-stamp')];
  const entranceProgress = new WeakMap();
  const story = scroller.querySelector('.album-story');
  const mountainScene = scroller.querySelector('.album-mountain-scene');
  const mountain = scroller.querySelector('.album-mountain-front');
  const mosaic = scroller.querySelector('.album-mosaic');
  const ground = scroller.querySelector('.album-ground-block');
  let layout;
  function measure() {
    verse.style.fontSize = '';
    const availableWidth = verse.clientWidth - parseFloat(getComputedStyle(verse).paddingLeft) - parseFloat(getComputedStyle(verse).paddingRight);
    const widestLine = Math.max(...lines.map(line => line.scrollWidth));
    if (widestLine > availableWidth) {
      verse.style.fontSize = (parseFloat(getComputedStyle(verse).fontSize) * availableWidth / widestLine * .97) + 'px';
    }
    const viewportHeight = mountainScene.querySelector('.album-mountain-stage').offsetHeight;
    ground.style.setProperty('--mountain-height', mountain.offsetHeight + 'px');
    mosaic.style.transform = '';
    mosaic.style.marginBottom = '';
    mosaic.style.marginTop = '';
    const positions = images.map(image => image.offsetTop + mosaic.offsetTop + ground.offsetTop);
    layout = { viewportHeight, positions, width: window.innerWidth };
  }
  let frame = 0;
  function paint() {
    frame = 0;
    if (messengerBrowser) {
      ground.style.transform = 'none';
      images.forEach(image => { image.style.transform = 'none'; });
      return;
    }
    const storyRect = story?.getBoundingClientRect();
    const { viewportHeight, positions } = layout;
    let groundShift = 0;
    if (mountainScene && ground) {
      const sceneRect = mountainScene.getBoundingClientRect();
      const stageHeight = mountainScene.querySelector('.album-mountain-stage').offsetHeight;
      const travel = Math.max(1, mountainScene.offsetHeight - stageHeight);
      const progress = Math.max(0, Math.min(1, -sceneRect.top / travel));
      // Native document scrolling supplies the rest of the movement. Apply
      // the original mountain speed to the shared mountain/gallery block.
      groundShift = reduced.matches ? 0 : progress * (travel - stageHeight * 1.12);
      ground.style.transform = 'translate3d(0,' + groundShift + 'px,0)';
    }
    images.forEach((image, i) => {
      const entrance = Math.max(0, Math.min(1, (viewportHeight - storyRect.top - positions[i] - groundShift) / Math.max(1, viewportHeight * .7)));
      const eased = Math.max(entranceProgress.get(image) || 0, entrance * entrance * (3 - 2 * entrance));
      entranceProgress.set(image, eased);
      const scale = .84 + .16 * eased;
      image.style.transform = i === 0 || reduced.matches ? 'none' : 'scale(' + scale.toFixed(4) + ')';
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  if (!messengerBrowser) window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => {
    if (window.innerWidth !== layout.width) {
      if (messengerBrowser && window.innerWidth !== appViewportWidth) {
        appViewportWidth = window.innerWidth;
        freezeAppViewport();
      }
      measure(); schedule();
    }
  });
  mountain?.querySelector('img').addEventListener('load', () => { measure(); schedule(); });
  document.addEventListener('visibilitychange', schedule);
  document.fonts?.ready.then(() => { measure(); schedule(); });
  reduced.addEventListener('change', () => { measure(); schedule(); });
  measure();
  paint();
}
