/*
  Portfolio app: rendering, routing (#/project/<slug>), EN/HE (LTR/RTL), and interactions
  (cursor follower, scroll reveals, hero parallax, hover-to-play covers).
  Content lives in js/content/*.js — this file only handles layout & behaviour.
*/
(function () {
  "use strict";

  const SITE = window.SITE_CONTENT;
  const PROJECTS = window.PORTFOLIO_PROJECTS;
  // <html data-flat> = all files sit in one folder (the upload copy made by tools/export-site.ps1)
  const FLAT = document.documentElement.hasAttribute("data-flat");
  const asset = (p) => (FLAT ? p.split("/").pop() : p);
  const imgUrl = (path, ext, suffix = "") => asset(`assets/img/${path}${suffix}.${ext}`);
  const LANGS = { en: "ltr", he: "rtl" };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const mq = (q) => window.matchMedia(q).matches;
  const reduceMotion = () => mq("(prefers-reduced-motion: reduce)");
  const finePointer = () => mq("(hover: hover) and (pointer: fine)");

  const els = {
    header: $("#siteHeader"),
    menuToggle: $("#menuToggle"),
    home: $("#homeView"),
    project: $("#projectView"),
    grid: $("#projectGrid"),
  };

  /* ── Language ─────────────────────────────────────────────── */

  let lang = "en";
  try {
    const saved = localStorage.getItem("lang");
    if (saved && LANGS[saved]) lang = saved;
  } catch (e) { /* storage unavailable — keep default */ }

  const t = (key) => key.split(".").reduce((o, k) => (o ? o[k] : undefined), SITE[lang]) ?? "";
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function setLang(next, { rerender = true } = {}) {
    lang = next;
    try { localStorage.setItem("lang", lang); } catch (e) { /* ignore */ }
    const html = document.documentElement;
    html.lang = lang;
    html.dir = LANGS[lang];
    $('meta[name="description"]').setAttribute("content", t("meta.description"));
    $$("[data-lang]").forEach((b) => {
      const active = b.dataset.lang === lang;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (rerender) renderAll();
    else document.title = t("meta.title");
  }

  /* ── Media helpers ────────────────────────────────────────── */

  function imgTag(im, alt, { sizes = "100vw", loading = "lazy", style = "" } = {}) {
    const src = imgUrl(im.path, im.ext);
    const mdW = Math.round((im.w * 1200) / Math.max(im.w, im.h)); // -md files are max 1200px on the long side
    const srcset = im.hasMd ? `srcset="${imgUrl(im.path, im.ext, "-md")} ${mdW}w, ${src} ${im.w}w" sizes="${sizes}"` : "";
    return `<img src="${src}" ${srcset} width="${im.w}" height="${im.h}" alt="${esc(alt)}"
      loading="${loading}" decoding="async"${style ? ` style="${style}"` : ""}>`;
  }

  const altFor = (p, n) => t("project.imageAlt").replace("{name}", p.name).replace("{n}", n);

  /* ── Home ─────────────────────────────────────────────────── */

  function renderStatic() {
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });

    const lines = t("hero.headline");
    $("#heroTitle").innerHTML = lines
      .map((line, i) =>
        `<span class="hero-line" style="--i:${i}"><span>${esc(line)}${
          i === lines.length - 1 ? '<span class="dot" aria-hidden="true"></span>' : ""}</span></span>`)
      .join(" ");

    $("#heroKeywords").innerHTML = t("hero.keywords")
      .map((w) => `<span>${esc(w)}</span>`)
      .join('<span class="sep" aria-hidden="true">·</span>');

    $("#projectCount").textContent = `(${pad(PROJECTS.length)})`;

    $("#aboutBody").innerHTML = t("about.paragraphs")
      .map((p, i) => `<p class="${i === 0 ? "about-lead" : ""}">${esc(p)}</p>`)
      .join("");

    const contact = window.SITE_CONTACT || {};
    const emailLink = $("#contactEmail");
    emailLink.href = `mailto:${contact.email}`;
    emailLink.textContent = contact.email;
    $("#contactLinkedin").href = contact.linkedin;

    const open = document.body.classList.contains("menu-open");
    $(".visually-hidden", els.menuToggle).textContent = open ? t("nav.close") : t("nav.menu");
    $("#year").textContent = new Date().getFullYear();
    $("#cursorLabel").textContent = t("projects.view");
  }

  function coverMedia(p, i) {
    const c = p.cover;
    const style = c.position ? `object-position:${c.position}` : "";
    const still = imgTag(c, p.name, { sizes: "(min-width: 760px) 50vw, 100vw", loading: i < 2 ? "eager" : "lazy", style });
    if (!c.video) return still;
    // The still image stays underneath; the loop fades in over it while it plays.
    const vStyle = c.videoPosition ? `object-position:${c.videoPosition}` : "";
    return `${still}<video class="card-video" muted loop playsinline disablepictureinpicture aria-hidden="true"
      preload="${window.COVER_PLAY === "hover" ? "none" : "metadata"}" ${vStyle ? `style="${vStyle}"` : ""}>
      <source src="${esc(asset(c.video))}" type="video/mp4"></video>`;
  }

  function renderGrid() {
    els.grid.innerHTML = PROJECTS.map((p, i) => `
      <a class="project-card reveal" href="#/project/${p.slug}" data-link data-slug="${p.slug}" data-cursor="view">
        <div class="card-media">
          ${coverMedia(p, i)}
          <div class="card-overlay" aria-hidden="true">
            <span class="card-overlay-name">${esc(p.name)}</span>
          </div>
        </div>
        <div class="card-meta">
          <span class="card-num">${pad(i + 1)}</span>
          <span class="card-name">${esc(p.name)}</span>
          <span class="card-arrow" aria-hidden="true">→</span>
        </div>
      </a>`).join("");
    els.grid.classList.toggle("is-odd", PROJECTS.length % 2 === 1);
    bindCardVideos();
  }

  /* ── Project page ─────────────────────────────────────────── */

  const GALLERY_SIZES = {
    full: ["100vw"],
    pair: ["(min-width: 760px) 50vw, 100vw"],
    trio: ["(min-width: 760px) 33vw, 100vw"],
    "wide-narrow": ["(min-width: 760px) 66vw, 100vw", "(min-width: 760px) 33vw, 100vw"],
    "narrow-wide": ["(min-width: 760px) 40vw, 100vw", "(min-width: 760px) 60vw, 100vw"],
    mosaic: ["(min-width: 760px) 60vw, 100vw", "(min-width: 760px) 40vw, 100vw", "(min-width: 760px) 40vw, 100vw"],
    float: ["(min-width: 760px) 60vw, 100vw"],
  };

  function galleryBlock(block, p, counter) {
    if (!block || !block.images || !block.images.length) return "";
    const sizes = GALLERY_SIZES[block.layout] || ["100vw"];
    return `<div class="gallery gallery--${block.layout} reveal">
      ${block.images.map((im, k) => `<figure class="gallery-item">
        ${imgTag(im, altFor(p, ++counter.n), { sizes: sizes[k] || sizes[0] })}
      </figure>`).join("")}
    </div>`;
  }

  // Project video: a YouTube link (any youtu.be / youtube.com form) or a local .mp4 file
  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : (/^[\w-]{11}$/.test(url) ? url : null);
  }
  function videoBlock(url, p, k) {
    const title = `${p.name} — video${p.videos.length > 1 ? ` ${k + 1}` : ""}`;
    const id = youtubeId(url);
    const inner = id
      ? `<iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1"
          title="${esc(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen></iframe>`
      : `<video src="${esc(asset(url))}" controls playsinline preload="metadata" title="${esc(title)}"></video>`;
    return `<figure class="pv-video reveal">${inner}</figure>`;
  }

  function renderProject(slug) {
    const index = PROJECTS.findIndex((p) => p.slug === slug);
    if (index < 0) return false;
    const p = PROJECTS[index];
    const tx = p.text[lang] || p.text.en;
    const next = PROJECTS[(index + 1) % PROJECTS.length];
    const counter = { n: 1 };
    const heading = (key, tag = "h2") => `<${tag} class="pv-heading">${esc(t("project." + key))}</${tag}>`;

    els.project.innerHTML = `
      <div class="container pv-top">
        <a class="back-link" href="#projects" data-link data-back="${p.slug}">
          <span class="arrow" aria-hidden="true">←</span><span>${esc(t("project.back"))}</span>
        </a>
        <span class="pv-num" dir="ltr">${pad(index + 1)} / ${pad(PROJECTS.length)}</span>
      </div>

      <header class="container pv-head">
        <h1 class="pv-title" lang="en" dir="ltr">${esc(p.name)}<span class="dot" aria-hidden="true"></span></h1>
      </header>

      <div class="container">
        <figure class="pv-hero${p.hero.fit ? ` pv-hero--${p.hero.fit}` : ""}">
          ${imgTag(p.hero, altFor(p, 1), { sizes: "100vw", loading: "eager" })}
        </figure>
      </div>

      <section class="container pv-block pv-overview reveal">
        ${heading("overview")}
        <p class="pv-lead">${esc(tx.overview)}</p>
      </section>

      <section class="container pv-qa" aria-label="${esc(t("project.why"))} ${esc(t("project.what"))} ${esc(t("project.how"))}">
        ${["why", "what", "how"].filter((k) => tx[k]).map((k) => `
          <div class="pv-qa-row reveal">
            <h3 class="pv-qa-q">${esc(t("project." + k))}</h3>
            <p class="pv-qa-a">${esc(tx[k])}</p>
          </div>`).join("")}
      </section>

      ${tx.concept ? `
      <section class="container pv-block pv-concept reveal">
        ${heading("concept")}
        ${tx.concept.split(/\n\s*\n/).map((para) => `<p>${esc(para.trim())}</p>`).join("")}
      </section>` : ""}

      <div class="container pv-gallery">
        ${(p.gallery || []).map((b) => galleryBlock(b, p, counter)).join("")}
      </div>

      ${(p.videos || []).length ? `
      <section class="container pv-videos">
        ${p.videos.map((v, k) => videoBlock(v, p, k)).join("")}
      </section>` : ""}

      <nav class="pv-end" aria-label="${esc(t("project.next"))}">
        <a class="pv-next" href="#/project/${next.slug}" data-link data-cursor="view">
          <span class="container pv-next-inner">
            <span class="pv-next-label">${esc(t("project.next"))}</span>
            <span class="pv-next-name" lang="en" dir="ltr">${esc(next.name)}</span>
            <span class="arrow" aria-hidden="true">→</span>
          </span>
        </a>
        <div class="container pv-end-links">
          <a class="back-link" href="#projects" data-link data-back="${p.slug}">
            <span class="arrow" aria-hidden="true">←</span><span>${esc(t("project.back"))}</span>
          </a>
        </div>
      </nav>`;
    return true;
  }

  /* ── Routing ──────────────────────────────────────────────── */

  let currentView = null;
  let pendingCard = null;

  function scrollToId(id, smooth) {
    const behavior = smooth && !reduceMotion() ? "smooth" : "instant";
    if (!id || id === "top") { window.scrollTo({ top: 0, behavior }); return; }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior, block: "start" });
  }

  function route({ smooth = false } = {}) {
    const hash = decodeURIComponent(location.hash.slice(1));
    const m = hash.match(/^\/project\/([\w-]+)/);

    if (m && renderProject(m[1])) {
      els.home.hidden = true;
      els.project.hidden = false;
      currentView = "project";
      document.body.dataset.view = "project";
      window.scrollTo({ top: 0, behavior: "instant" });
      document.title = `${PROJECTS.find((p) => p.slug === m[1]).name} — ${t("meta.title")}`;
      setActiveNav(null);
      observeReveals();
      return;
    }

    const wasProject = currentView === "project";
    els.project.hidden = true;
    els.project.innerHTML = "";
    els.home.hidden = false;
    currentView = "home";
    document.body.dataset.view = "home";
    document.title = t("meta.title");
    observeReveals();

    // Coming back from a project page: land on that project's card
    if (wasProject && pendingCard) {
      const card = $(`.project-card[data-slug="${pendingCard}"]`);
      pendingCard = null;
      if (card) {
        card.classList.add("is-visible");
        card.scrollIntoView({ block: "center", behavior: "instant" });
        return;
      }
    }
    scrollToId(hash || "top", smooth && !wasProject);
  }

  // Soft page transition between views
  function navigate(href) {
    const toProject = href.startsWith("#/project/");
    const switching = toProject || currentView === "project";
    const go = () => {
      if (href === location.hash || (href === "#top" && !location.hash)) route({ smooth: true });
      else {
        history.pushState(null, "", href === "#top" ? location.pathname + location.search : href);
        route({ smooth: true });
      }
    };
    if (!switching || reduceMotion()) { go(); return; }
    document.body.classList.add("is-leaving");
    setTimeout(() => {
      go();
      requestAnimationFrame(() => document.body.classList.remove("is-leaving"));
    }, 260);
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-link]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (a.dataset.back) pendingCard = a.dataset.back;
    closeMenu();
    navigate(a.getAttribute("href"));
  });

  window.addEventListener("popstate", () => route({ smooth: false }));

  /* ── Active nav state ─────────────────────────────────────── */

  function setActiveNav(id) {
    $$("[data-nav]").forEach((a) => a.classList.toggle("is-active", a.dataset.nav === id));
  }

  if ("IntersectionObserver" in window) {
    const visible = new Map();
    const updateNav = () => {
      if (currentView !== "home") return;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setActiveNav(atBottom || visible.get("contact") ? "contact"
        : visible.get("about") ? "about" : visible.get("projects") ? "projects" : null);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => visible.set(en.target.id, en.isIntersecting));
      updateNav();
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["projects", "about", "contact"].forEach((id) => io.observe(document.getElementById(id)));
    window.addEventListener("scroll", updateNav, { passive: true });
  }

  /* ── Contact: copy e-mail ─────────────────────────────────── */

  const copyBtn = $("#contactCopy");
  let copyTimer = null;
  copyBtn.addEventListener("click", async () => {
    const email = (window.SITE_CONTACT || {}).email || "";
    try {
      await navigator.clipboard.writeText(email);
    } catch (e) { // older browsers / no permission: select-and-copy fallback
      const ta = document.createElement("textarea");
      ta.value = email; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (err) { /* ignore */ }
      ta.remove();
    }
    copyBtn.textContent = `${t("contact.copied")} ✓`;
    copyBtn.classList.add("is-done");
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyBtn.textContent = t("contact.copy"); copyBtn.classList.remove("is-done"); }, 2000);
  });

  /* ── Scroll reveals ───────────────────────────────────────── */

  const revealIO = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) { en.target.classList.add("is-visible"); revealIO.unobserve(en.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
    : null;

  function observeReveals() {
    $$(".reveal:not(.is-visible)").forEach((el) => {
      if (!revealIO || reduceMotion()) el.classList.add("is-visible");
      else revealIO.observe(el);
    });
  }

  /* ── Header, menu, language ───────────────────────────────── */

  function closeMenu() {
    document.body.classList.remove("menu-open");
    els.menuToggle.setAttribute("aria-expanded", "false");
    $(".visually-hidden", els.menuToggle).textContent = t("nav.menu");
  }

  els.menuToggle.addEventListener("click", () => {
    const open = !document.body.classList.contains("menu-open");
    document.body.classList.toggle("menu-open", open);
    els.menuToggle.setAttribute("aria-expanded", String(open));
    $(".visually-hidden", els.menuToggle).textContent = open ? t("nav.close") : t("nav.menu");
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  window.matchMedia("(min-width: 760px)").addEventListener("change", closeMenu);

  $$("[data-lang]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.lang === lang) return;
    setLang(b.dataset.lang);
    closeMenu();
  }));

  /* ── Scroll-driven effects: header state + hero parallax ──── */

  /* ── Hero teasers: two different random products, one per side ── */

  function buildHeroProducts() {
    const list = window.HERO_PRODUCTS || [];
    if (list.length < 2) return;
    // ?hero=left,right forces a pair (handy for previewing)
    const forced = (new URLSearchParams(location.search).get("hero") || "").split(",")
      .map((id) => list.find((p) => p.id === id.trim())).filter(Boolean);
    let pair;
    if (forced.length === 2 && forced[0] !== forced[1]) pair = forced;
    else {
      const a = Math.floor(Math.random() * list.length);
      let b = Math.floor(Math.random() * (list.length - 1));
      if (b >= a) b++;
      pair = [list[a], list[b]];
    }
    const art = $("#heroArt");
    pair.forEach((p, i) => {
      const side = i === 0 ? "left" : "right";
      const el = document.createElement("div");
      el.className = `hero-product hero-product--${side}`;
      el.dataset.depth = side === "left" ? "-14" : "18";
      el.dataset.product = p.id;
      const s = el.style;
      s.setProperty("--ar", (p.w / p.h).toFixed(4));
      s.setProperty("--fx", p.fx); s.setProperty("--fy", p.fy);
      s.setProperty("--s", p.size); s.setProperty("--sm", p.sizeMobile || p.size * 0.52);
      const nudge = p[side] || {};
      if (nudge.x) s.setProperty("--ax", nudge.x);
      if (nudge.y) s.setProperty("--ay", nudge.y);
      el.innerHTML = `<img src="${asset(`assets/img/hero/${p.src}`)}" width="${p.w}" height="${p.h}" alt="" decoding="async" fetchpriority="high">`;
      art.appendChild(el);
    });
  }
  buildHeroProducts();

  const hero = $(".hero");
  const products = $$(".hero-product");
  let mouseX = 0, mouseY = 0, ticking = false;

  function updateMotion() {
    ticking = false;
    const y = window.scrollY;
    els.header.classList.toggle("is-scrolled", y > 8);
    if (reduceMotion() || currentView !== "home") return;
    const vh = window.innerHeight;
    if (y > vh * 1.2) return;
    const p = Math.min(1, y / vh);
    hero.style.setProperty("--scroll", p.toFixed(3));
    products.forEach((el) => {
      const d = parseFloat(el.dataset.depth) || 0;
      el.style.setProperty("--px", `${(mouseX * d).toFixed(1)}px`);
      el.style.setProperty("--py", `${(mouseY * d * 0.6 + p * Math.abs(d) * 9).toFixed(1)}px`);
    });
  }
  const requestMotion = () => { if (!ticking) { ticking = true; requestAnimationFrame(updateMotion); } };
  window.addEventListener("scroll", requestMotion, { passive: true });

  /* ── Cursor follower & mouse parallax (mouse devices) ─────── */

  const cursor = $("#cursor");
  let cx = -100, cy = -100, tx = -100, ty = -100, cursorRaf = null;

  function cursorLoop() {
    cx += (tx - cx) * 0.22;
    cy += (ty - cy) * 0.22;
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    cursorRaf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.3 ? requestAnimationFrame(cursorLoop) : null;
  }

  function updateCursorTarget(node) {
    const target = node && node.closest ? node.closest("[data-cursor], a, button") : null;
    cursor.classList.toggle("is-view", !!(target && target.dataset.cursor === "view"));
    cursor.classList.toggle("is-link", !!(target && !target.dataset.cursor));
  }
  // Content moves under a still mouse while scrolling — re-check what's under it
  window.addEventListener("scroll", () => {
    if (document.body.classList.contains("has-cursor")) updateCursorTarget(document.elementFromPoint(tx, ty));
  }, { passive: true });

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !finePointer()) return;
    document.body.classList.add("has-cursor");
    tx = e.clientX; ty = e.clientY;
    if (reduceMotion()) { cx = tx; cy = ty; cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; }
    else if (!cursorRaf) cursorRaf = requestAnimationFrame(cursorLoop);
    updateCursorTarget(e.target);

    if (currentView === "home" && e.clientY < window.innerHeight * 1.1) {
      mouseX = e.clientX / window.innerWidth - 0.5;
      mouseY = e.clientY / window.innerHeight - 0.5;
      requestMotion();
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => document.body.classList.remove("has-cursor"));
  document.documentElement.addEventListener("mouseleave", () => document.body.classList.remove("has-cursor"));

  /* ── Video covers: play on hover (mouse) / in view (touch) ── */

  let videoIO = null;
  function bindCardVideos() {
    const videos = $$(".card-video", els.grid);
    if (!videos.length) return;
    if (reduceMotion()) return;
    const media = (v) => v.closest(".card-media");
    const start = (v) => {
      v.currentTime = 0;
      v.play().catch(() => {});
    };
    const stop = (v) => {
      media(v).classList.remove("is-playing");
      v.pause();
    };
    // Show the loop only once frames are actually playing, so the still never flashes blank.
    videos.forEach((v) => v.addEventListener("playing", () => { if (!v.paused) media(v).classList.add("is-playing"); }));

    const always = window.COVER_PLAY !== "hover";
    if (!always && finePointer()) {
      // Computer: a cover comes alive only while the mouse is on it.
      videos.forEach((v) => {
        const card = v.closest(".project-card");
        card.addEventListener("mouseenter", () => start(v));
        card.addEventListener("mouseleave", () => stop(v));
        card.addEventListener("focus", () => start(v));
        card.addEventListener("blur", () => stop(v));
      });
    } else if ("IntersectionObserver" in window) {
      // "always": every cover on screen loops. Phones in "hover" mode: the card that is mostly on screen plays.
      if (videoIO) videoIO.disconnect();
      videoIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => (en.isIntersecting ? start(en.target) : stop(en.target)));
      }, { threshold: always ? 0.1 : 0.6 });
      videos.forEach((v) => videoIO.observe(v));
    }
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function renderAll() {
    renderStatic();
    renderGrid();
    if (currentView === "project") {
      const y = window.scrollY;
      route();
      window.scrollTo({ top: y, behavior: "instant" }); // keep reading position when switching language
    } else {
      document.title = t("meta.title");
      observeReveals();
    }
  }

  setLang(lang, { rerender: false });
  renderStatic();
  renderGrid();
  route();
  updateMotion();
  requestAnimationFrame(() => document.body.classList.add("is-loaded"));
})();
