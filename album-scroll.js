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
  let frame = 0;
  function paint() {
    frame = 0;
    const story = scroller.querySelector('.album-story');
    const travel = story ? story.offsetHeight - scroller.clientHeight : scroller.clientHeight * 2.2;
    const progress = scroller.scrollTop / Math.max(1, travel);
    // Layout measurements ignore scale, preventing scroll/transform feedback.
    const positions = images.map(image => image.offsetTop + image.parentElement.offsetTop);
    lines.forEach((line, i) => {
      const reveal = Math.max(0, Math.min(1, (progress - i * .21) / .27));
      const amount = reduced.matches ? 1 : reveal * reveal * (3 - 2 * reveal);
      line.style.opacity = String(amount);
      line.style.transform = 'translateY(' + (1 - amount) * 12 + 'px)';
    });
    images.forEach((image, i) => {
      const entrance = Math.max(0, Math.min(1, (scroller.scrollTop + scroller.clientHeight - positions[i]) / Math.max(1, scroller.clientHeight * .7)));
      const eased = entrance * entrance * (3 - 2 * entrance);
      const scale = .84 + .16 * eased;
      image.style.transform = reduced.matches ? 'none' : 'scale(' + scale.toFixed(4) + ')';
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  scroller.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  paint();
}
