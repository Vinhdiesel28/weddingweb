const section = document.querySelector('#couple');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
if (section && 'IntersectionObserver' in window && !reduced.matches) {
  section.classList.add('couple-motion');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.target.classList.contains('couple-portrait')) return;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    });
  }, { threshold:.12 });
  section.querySelectorAll('[data-couple-reveal]:not(.couple-portrait)').forEach(element => observer.observe(element));
}
