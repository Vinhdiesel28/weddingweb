const scroller = document.querySelector('#album [data-scroll]');
const verse = document.querySelector('.album-verse');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const touchLayout = matchMedia('(pointer:coarse)');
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
      groundShift = reduced.matches || touchLayout.matches ? 0 : progress * (travel - stageHeight * 1.12);
      const transform = groundShift ? 'translate3d(0,' + groundShift + 'px,0)' : 'none';
      if (ground.style.transform !== transform) ground.style.transform = transform;
    }
    images.forEach((image, i) => {
      const entrance = Math.max(0, Math.min(1, (viewportHeight - storyRect.top - positions[i] - groundShift) / Math.max(1, viewportHeight * .7)));
      const eased = Math.max(entranceProgress.get(image) || 0, entrance * entrance * (3 - 2 * entrance));
      entranceProgress.set(image, eased);
      const scale = .84 + .16 * eased;
      const transform = i === 0 || reduced.matches || touchLayout.matches || eased === 1 ? 'none' : 'scale(' + scale.toFixed(4) + ')';
      if (image.style.transform !== transform) image.style.transform = transform;
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  window.addEventListener('scroll', () => { if (!touchLayout.matches) schedule(); }, { passive: true });
  window.addEventListener('resize', () => {
    if (window.innerWidth !== layout.width) { measure(); schedule(); }
  });
  mountain?.querySelector('img').addEventListener('load', () => { measure(); schedule(); });
  document.addEventListener('visibilitychange', schedule);
  document.fonts?.ready.then(() => { measure(); schedule(); });
  reduced.addEventListener('change', () => { measure(); schedule(); });
  touchLayout.addEventListener('change', () => { measure(); schedule(); });
  measure();
  paint();
}
