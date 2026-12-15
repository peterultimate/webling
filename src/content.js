/* Webling: content script entry point. Mounts the overlay canvas, drives the
   animation loop, and makes the pet follow the reader's cursor. */
;(() => {
  const NS = (globalThis.Webling = globalThis.Webling || {});
  if (NS.__booted) return;
  NS.__booted = true;

  const DEFAULTS = { enabled: true, follow: true, scale: 0.5, speed: 1, debug: false };
  const settings = Object.assign({}, DEFAULTS);

  let canvas = null;
  let ctx = null;
  let spider = null;

  let rafId = 0;
  let lastTime = 0;

  const cursor = { x: -999, y: -999, active: false };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // System theme: dark => white spider, light => black spider.
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  // The pet lives in the article body: it may only crawl over .mw-body p.
  const PARA_SELECTOR = '.mw-body p';
  let paraRects = [];
  let paraTimer = 0;
  let lastScrollY = 0;
  let crawlY = 0; // extra downward pull while the reader scrolls
  let fleeTimer = 0; // while > 0 the pet scampers away from a poke
  const fleeTarget = { x: 0, y: 0 };
  let wanderRest = 0; // seconds left in a between-walks rest (follow off)
  let wandering = false; // true while strolling toward a self-chosen spot

  function refreshParagraphs() {
    const els = document.querySelectorAll(PARA_SELECTOR);
    const rects = [];
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (r.width > 1 && r.height > 1) rects.push(r);
    }
    paraRects = rects;
  }

  // Clamp a point into the nearest paragraph box so the pet never leaves the text.
  function clampToParagraphs(x, y) {
    if (!paraRects.length) return { x, y };
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < paraRects.length; i++) {
      const r = paraRects[i];
      const cx = clamp(x, r.left, r.right);
      const cy = clamp(y, r.top, r.bottom);
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d < bd) {
        bd = d;
        best = { x: cx, y: cy };
        if (d === 0) break;
      }
    }
    return best;
  }

  // Pick a spot on the text for the pet to stroll to on its own. Only text
  // inside the current viewport counts (so it never wanders off-screen), and
  // it favours a short stroll over a marathon so it can settle and rest after.
  function wanderTarget() {
    if (!paraRects.length) refreshParagraphs();
    const pad = 40;
    const vis = paraRects.filter(
      (r) => r.bottom > pad && r.top < window.innerHeight - pad && r.right > pad && r.left < window.innerWidth - pad
    );
    const pool = vis.length ? vis : paraRects;
    if (!pool.length) return null;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < 8; i++) {
      const r = pool[Math.floor(Math.random() * pool.length)];
      const x = clamp(r.left + Math.random() * r.width, pad, window.innerWidth - pad);
      const y = clamp(r.top + Math.random() * r.height, pad, window.innerHeight - pad);
      const d = spider ? Math.hypot(x - spider.x, y - spider.y) : 260;
      if (d >= 120 && d <= 400) return { x, y }; // a nice, short stroll
      const score = Math.abs(d - 260);
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
    return best;
  }

  // Luma of the page background in [0,1], or null when it is transparent
  // (the system theme decides in that case).
  function pageLuma() {
    const c = getComputedStyle(document.body).backgroundColor;
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return null;
    const p = m[1].split(',').map((v) => parseFloat(v));
    const a = p.length > 3 ? p[3] : 1;
    if (a < 0.5) return null;
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  }

  function applyTheme() {
    if (!spider) return;
    // Match the page the spider sits on; when the page has no background of
    // its own, fall back to the system theme.
    const luma = pageLuma();
    const dark = luma === null ? !!(darkQuery && darkQuery.matches) : luma < 0.45;
    if (dark) {
      spider.ink = '#fff';
      spider.shadow = '#DF1F2D';
    } else {
      spider.ink = '#000';
      spider.shadow = '#DF1F2D';
    }
  }

  function onResize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    applyTheme();
    refreshParagraphs();
    paraTimer = 0.5;
  }

  function onScroll() {
    refreshParagraphs();
    paraTimer = 0.5;
  }

  function onMouseMove(e) {
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.active = true;
  }

  // Poked: startle, then scamper away from the pointer along the text.
  function fleeFrom(px, py) {
    if (!spider) return;
    const vx = spider.x - px;
    const vy = spider.y - py;
    const vlen = Math.hypot(vx, vy);
    const ang = vlen > 6 ? Math.atan2(vy, vx) : Math.random() * Math.PI * 2;
    const dist = 220 + Math.random() * 140;
    const t = clampToParagraphs(px + Math.cos(ang) * dist, py + Math.sin(ang) * dist);
    fleeTarget.x = clamp(t.x, 16, window.innerWidth - 16);
    fleeTarget.y = clamp(t.y, 16, window.innerHeight - 16);
    fleeTimer = 1.2;
    spider.pet();
    spider.boinkNow();
    spider.boost = Math.max(spider.boost, 2.4);
  }

  function onMouseDown(e) {
    if (!spider) return;
    const hit = Math.hypot(e.clientX - spider.x, e.clientY - spider.y);
    if (hit < 46 * spider.scale) fleeFrom(e.clientX, e.clientY);
  }

  function mount() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'webling-canvas';
    canvas.setAttribute('data-webling', 'canvas');
    (document.body || document.documentElement).appendChild(canvas);
    ctx = canvas.getContext('2d');

    spider = new NS.Spider(settings.scale);
    // The text is the only ground, for the body and for every foot.
    spider.groundClamp = clampToParagraphs;
    applyTheme();
    onResize();

    // Drop the pet onto the article text.
    const spot = clampToParagraphs(window.innerWidth * 0.5, window.innerHeight * 0.4);
    spider.x = spot.x;
    spider.y = spot.y;
    spider.setTarget(spot.x, spot.y);
    spider.buildPaws();
    lastScrollY = window.scrollY;

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', () => (cursor.active = false));
    window.addEventListener('mousedown', onMouseDown, { passive: true });

    // Repaint the spider the moment the system theme flips.
    if (darkQuery) {
      const onTheme = () => applyTheme();
      if (darkQuery.addEventListener) darkQuery.addEventListener('change', onTheme);
      else darkQuery.addListener(onTheme);
    }

    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function drawDebug() {
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.beginPath();
    ctx.arc(spider.tx, spider.ty, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);

    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);

    if (!settings.enabled) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      return;
    }

    paraTimer -= dt;
    if (paraTimer <= 0) {
      refreshParagraphs();
      applyTheme();
      paraTimer = 0.5;
    }

    // Scroll makes the pet crawl down the article instead of standing still,
    // then it eases back to the cursor once scrolling stops.
    const sy = window.scrollY;
    const dsy = sy - lastScrollY;
    lastScrollY = sy;
    if (dsy) crawlY += dsy * 0.7;
    const maxDrift = window.innerHeight * 0.45;
    crawlY = clamp(crawlY, -maxDrift, maxDrift);
    if (!dsy) crawlY *= Math.exp(-dt);

    spider.setScale(settings.scale);
    if (fleeTimer > 0) {
      // Scampering away from the last poke; the cursor is ignored until it calms.
      fleeTimer -= dt;
      spider.setTarget(fleeTarget.x, fleeTarget.y);
    } else if (settings.follow && cursor.active) {
      const t = clampToParagraphs(cursor.x, cursor.y + crawlY);
      spider.setTarget(t.x, t.y);
    } else if (!settings.follow) {
      // Left to its own devices: stroll a little, then stop and rest a beat.
      if (!wandering) {
        const w = wanderTarget();
        if (w) {
          spider.setTarget(w.x, w.y);
          wandering = true;
        }
      } else if (wanderRest > 0) {
        wanderRest -= dt;
        spider.setTarget(spider.x, spider.y); // settled: hold position
        if (wanderRest <= 0) wandering = false; // rest over, choose a new spot
      } else if (Math.hypot(spider.tx - spider.x, spider.ty - spider.y) < 16) {
        wanderRest = 1.2 + Math.random() * 2.8; // arrived: rest before the next walk
        spider.setTarget(spider.x, spider.y);
      }
    }
    spider.update(dt, settings.speed);

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (settings.debug) drawDebug();
    spider.draw(ctx);
  }

  function summon() {
    if (!spider) return;
    refreshParagraphs();
    const spot = clampToParagraphs(window.innerWidth * 0.5, window.innerHeight * 0.35);
    spider.x = spot.x;
    spider.y = spot.y;
    spider.vx = 0;
    spider.vy = 0;
    crawlY = 0;
    fleeTimer = 0;
    spider.buildPaws();
    spider.pet();
  }

  function load() {
    chrome.storage.local.get(DEFAULTS, (stored) => {
      Object.assign(settings, DEFAULTS, stored || {});
      mount();
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const key in changes) {
      if (key in settings) settings[key] = changes[key].newValue;
      if (key === 'follow') {
        // React to the toggle at once: start fresh when handed back control.
        wanderRest = 0;
        wandering = false;
      }
    }
  });

  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (!msg) return;
    if (msg.type === 'webling:summon') {
      summon();
      respond({ ok: true });
    }
  });

  load();
})();
