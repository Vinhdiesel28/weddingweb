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
  let layout;
  function measure() {
    verse.style.fontSize = '';
    const availableWidth = verse.clientWidth - parseFloat(getComputedStyle(verse).paddingLeft) - parseFloat(getComputedStyle(verse).paddingRight);
    const widestLine = Math.max(...lines.map(line => line.scrollWidth));
    if (widestLine > availableWidth) {
      verse.style.fontSize = (parseFloat(getComputedStyle(verse).fontSize) * availableWidth / widestLine * .97) + 'px';
    }
    const viewportHeight = mountainScene.querySelector('.album-mountain-stage').offsetHeight;
    const mountainImage = mountain.querySelector('img');
    const mountainHeight = mountainImage.offsetHeight || mountain.offsetWidth * 517 / 2171;
    mountain.style.setProperty('--mountain-image-height', Math.max(0, mountainHeight - 1) + 'px');
    // Compute the join once, outside scrolling. The gallery overlaps the lower
    // half of the mountain at the end of its rise, in normal document flow.
    // Reset khoảng cách cũ
mosaic.style.transform = '';
mosaic.style.marginBottom = '';
mosaic.style.marginTop = '0px';

// Vị trí đáy ảnh núi khi chuyển động kết thúc
const travel = mountainScene.offsetHeight - viewportHeight;

const mountainBottom =
  mountainScene.getBoundingClientRect().top +
  travel +
  mountain.offsetTop +
  mountainHeight -
  viewportHeight * 0.92;

// Vị trí bắt đầu thực tế của album
const mosaicTop = mosaic.getBoundingClientRect().top;

// Kéo album lên đúng sát chân núi
const gap = mosaicTop - mountainBottom;

mosaic.style.marginTop = reduced.matches
  ? '0px'
  : `${Math.round(-gap - 2)}px`;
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
    }
    images.forEach((image, i) => {
      const entrance = Math.max(0, Math.min(1, (viewportHeight - storyRect.top - positions[i]) / Math.max(1, viewportHeight * .7)));
      const eased = entrance * entrance * (3 - 2 * entrance);
      const scale = .84 + .16 * eased;
      image.style.transform = i === 0 || reduced.matches ? 'none' : 'scale(' + scale.toFixed(4) + ')';
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => {
    if (window.innerWidth !== layout.width) { measure(); schedule(); }
  });
  mountain?.querySelector('img').addEventListener('load', () => { measure(); schedule(); });
  document.addEventListener('visibilitychange', schedule);
  document.fonts?.ready.then(() => { measure(); schedule(); });
  reduced.addEventListener('change', () => { measure(); schedule(); });
  measure();
  paint();
}
