const section = document.querySelector('#couple');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (section && 'IntersectionObserver' in window && !reduced.matches) {
  const touch = matchMedia('(pointer:coarse)').matches;
  section.classList.add('couple-motion');
  section.classList.toggle('couple-touch', touch);
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || (!touch && entry.target.classList.contains('couple-portrait'))) return;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    });
  }, { threshold:.12 });
  section.querySelectorAll('[data-couple-reveal]').forEach(element => observer.observe(element));
  if (!touch) {
  const portraits = [...section.querySelectorAll('.couple-portrait')];
  const shifts = new WeakMap();
  const revealed = new WeakMap();
  let frame = 0;
  function paint() {
    frame = 0;
    portraits.forEach(portrait => {
      const rect = portrait.getBoundingClientRect();
      const naturalTop = rect.top - (shifts.get(portrait) || 0);
      const distance = Math.min(innerHeight * .55, portrait.offsetHeight * .65);
      const progress = reduced.matches ? 1 : Math.max(0, Math.min(1, (innerHeight * .94 - naturalTop) / Math.max(1, distance)));
      const amount = Math.max(revealed.get(portrait) || 0, progress * progress * (3 - 2 * progress));
      revealed.set(portrait, amount);
      const shift = (1 - amount) * 28;
      shifts.set(portrait, shift);
      portrait.style.setProperty('--portrait-reveal', String(amount));
      portrait.style.setProperty('--portrait-shift', shift + 'px');
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
  window.addEventListener('scroll', schedule, { passive:true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  paint();
  }
}
