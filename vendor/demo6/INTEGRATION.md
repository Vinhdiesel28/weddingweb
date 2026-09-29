# Demo 6 — wedding album integration

Source: user-provided `webGLImageTransitions-master.zip`, Codrops Creative WebGL Image Transitions (2019). Original README and library license headers are preserved.

Only `js/three.js`, `js/gsap.js`, `js/sketch.js`, `js/demo6.js` and `img/disp1.jpg` were selected, plus the upstream README for attribution/licensing. No sample photos, debug GUI or other demos are loaded.

The demo 6 displacement shader retains its rotation angles and intensity. Separate cover coordinates allow images of different aspect ratios. Sketch is adapted for the site's dialog, click/swipe/keyboard controls, demand rendering, responsive pixel ratio, adjacent-image preloading, reduced-motion crossfade, errors and disposal. Three.js and GSAP are the supplied local libraries; no CDN dependency is needed for this viewer.

The source effect is full-bleed cover, so edges may be cropped on portrait screens. Original album files are unchanged. Existing depth-gallery files are retained but are no longer the active viewer.
