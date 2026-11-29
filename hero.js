/*
  Opening-screen product teasers.
  Every visit picks two different products at random: one enters from the left edge, one from the right,
  roughly half of each hidden off-screen.

  Images: assets/img/hero/ (made by tools/prepare-hero.ps1 from Design/hero-sources/).

  Per product:
    src, w, h   image file and its pixel size
    fx, fy      the product's centre inside the image (0–1). This point is placed on the screen edge.
    size        image height on desktop, in % of the screen height (vh)
    sizeMobile  same, on phones
    left/right  optional { x, y } to nudge that product on one side (e.g. { y: "86vh" })

  Preview a specific pair: add ?hero=<left>,<right> to the address, e.g.  ?hero=tangrid,senin
*/
window.HERO_PRODUCTS = [
  { id: "senin",           src: "senin.png",           w: 900,  h: 1500, fx: 0.5, fy: 0.457, size: 138, sizeMobile: 68,
    left: { x: "9vw" } },
  { id: "scoop-n-sail",    src: "scoop.png",           w: 1674, h: 722,  fx: 0.5, fy: 0.5,   size: 40,  sizeMobile: 21,
    right: { y: "80vh" } },
  { id: "jetaid",          src: "jetaid.png",          w: 1117, h: 1306, fx: 0.5, fy: 0.5,   size: 74,  sizeMobile: 38 },
  { id: "kapro-infraedge", src: "kapro-infraedge.png", w: 742,  h: 172,  fx: 0.5, fy: 0.6,   size: 22,  sizeMobile: 11,
    right: { y: "82vh" } },
  { id: "memory-pearls",   src: "memory-pearls.png",   w: 1195, h: 959,  fx: 0.5, fy: 0.5,   size: 52,  sizeMobile: 27 },
  { id: "tangrid",         src: "tangrid.png",         w: 710,  h: 1400, fx: 0.5, fy: 0.5,   size: 80,  sizeMobile: 44,
    left: { y: "84vh" }, right: { y: "74vh" } },
];
