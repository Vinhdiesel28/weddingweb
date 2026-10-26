// Keep document artwork steady while mobile browser toolbars expand/collapse.
// Dialogs retain their own viewport sizing so their controls remain reachable.
(() => {
  const root = document.documentElement;
  const mobile = matchMedia('(pointer:coarse)');
  let width = window.innerWidth;
  function measure() {
    if (!mobile.matches) {
      root.style.removeProperty('--layout-vh');
      return;
    }
    root.style.setProperty('--layout-vh', window.innerHeight / 100 + 'px');
  }
  measure();
  window.addEventListener('resize', () => {
    if (window.innerWidth === width && mobile.matches) return;
    width = window.innerWidth;
    measure();
  }, { passive:true });
  mobile.addEventListener('change', measure);
})();
