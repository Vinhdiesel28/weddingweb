const scroller = document.querySelector('#album [data-scroll]');
const verse = document.querySelector('.album-verse');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (scroller && verse) {
  const lines = verse.innerHTML.split(/<br\s*\/?\s*>/i).map(text => {
    const line = document.createElement('span');
    line.className = 'album-line';
    line.textContent = text;
    return line;
  });
  verse.replaceChildren(...lines);
  const images = [...scroller.querySelectorAll('.memory-stamp')];
  const story = scroller.querySelector('.album-story');
  const mountainScene = scroller.querySelector('.album-mountain-scene');
  const mountain = scroller.querySelector('.album-mountain-front');
  const mosaic = scroller.querySelector('.album-mosaic');
  const footer = scroller.querySelector('.album-footer');
  const mobileLayout = matchMedia('(max-width:720px)');
  let mosaicOffset = 0;
  let layout;
  function measure() {
    verse.style.fontSize = '';
    const availableWidth = verse.clientWidth - parseFloat(getComputedStyle(verse).paddingLeft) - parseFloat(getComputedStyle(verse).paddingRight);
    const widestLine = Math.max(...lines.map(line => line.scrollWidth));
    if (widestLine > availableWidth) {
      verse.style.fontSize = (parseFloat(getComputedStyle(verse).fontSize) * availableWidth / widestLine * .97) + 'px';
    }
    const viewportHeight = document.documentElement.clientHeight;
    const positions = images.map(image => image.offsetTop + image.parentElement.offsetTop);
    layout = { viewportHeight, positions, width: window.innerWidth };
  }
  let frame = 0;
  function paint() {
    frame = 0;
    const storyRect = story?.getBoundingClientRect();
    const { viewportHeight, positions } = layout;
    if (mountainScene && mountain) {
      const sceneRect = mountainScene.getBoundingClientRect();
      const stageHeight = mountainScene.querySelector('.album-mountain-stage').offsetHeight;
      const travel = Math.max(1, mountainScene.offsetHeight - stageHeight);
      const progress = Math.max(0, Math.min(1, -sceneRect.top / travel));
      mountain.style.transform = reduced.matches ? 'none' : 'translate3d(0,' + (-progress * stageHeight * .92) + 'px,0)';
      if (!reduced.matches) {
        const mountainImageRect = mountain.querySelector('img').getBoundingClientRect();
        const mountainBottom = mountainImageRect.bottom - mountainImageRect.height * .48;
        const mosaicTop = (mobileLayout.matches ? images[0] : mosaic).getBoundingClientRect().top - mosaicOffset;
        mosaicOffset = mountainBottom - mosaicTop - 2;
        mosaic.style.transform = 'translate3d(0,' + mosaicOffset + 'px,0)';
        // Match document height to the gallery's visual position, so RSVP
        // follows the last image instead of leaving the old translated space.
        mosaic.style.marginBottom = mosaicOffset + 'px';
        if (footer) footer.style.transform = '';
      } else {
        mosaicOffset = 0; mosaic.style.transform = '';
        mosaic.style.marginBottom = '';
        if (footer) footer.style.transform = '';
      }
    }
    images.forEach((image, i) => {
      const entrance = Math.max(0, Math.min(1, (viewportHeight - storyRect.top - positions[i]) / Math.max(1, viewportHeight * .7)));
      const eased = entrance * entrance * (3 - 2 * entrance);
      const scale = .84 + .16 * eased;
      image.style.transform = i === 0 || reduced.matches ? 'none' : 'scale(' + scale.toFixed(4) + ')';
    });
    // Mobile sticky layers can move on the compositor between scroll events.
    // Follow their actual edge every frame while this transition is on screen.
    if (mobileLayout.matches && !reduced.matches && !document.hidden && mountainScene) {
      const rect = mountainScene.getBoundingClientRect();
      if (rect.top < viewportHeight && rect.bottom > 0) schedule();
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => {
    measure(); schedule();
  });
  window.visualViewport?.addEventListener('resize', () => { measure(); schedule(); });
  mountain?.querySelector('img').addEventListener('load', schedule);
  document.addEventListener('visibilitychange', schedule);
  document.fonts?.ready.then(() => { measure(); schedule(); });
  reduced.addEventListener('change', schedule);
  measure();
  paint();
}
