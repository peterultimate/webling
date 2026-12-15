/* Webling: the spider itself — a faithful port of the reference canvas spider
   (Fabio Ottaviani / Supahfunk). Eight paws ring the body and scuttle to new
   spots as the pet moves; legs are arched quadratic curves over light shadows.
   The reference drives this from the pointer, and so do we. */
;(() => {
  const NS = (globalThis.Webling = globalThis.Webling || {});
  const TAU = Math.PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // gsap 'power3.out'
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  // random(start, range) from the reference: start ± range, uniformly.
  const random = (start, range) => start - range + Math.random() * range * 2;

  // Exact tuning values from the reference spider.
  const OPTS = {
    cellSize: 40,
    pawRadius: 94,
    pawHeight: 200,
    pawRandomStep: 0.2,
    bodyHeight: 20,
    spiderOffsetX: 30,
    spiderOffsetY: 40,
    shadowY: 0.3,
    speed: 0.12,
    gravity: 1700 // px/s² — how hard it drops when its grip is broken
  };

  class Spider {
    constructor(scale) {
      this.scale = scale || 1;
      this.x = window.innerWidth * 0.5;
      this.y = window.innerHeight * 0.4;
      this.tx = this.x;
      this.ty = this.y;
      this.vx = 0;
      this.vy = 0;
      this.boost = 1;
      this.maxSpeedBase = 168;
      this.ink = '#000';
      this.shadow = '#DF1F2D';
      this.jump = 0;
      this.jumpV = 0;
      this.boink = 0;
      this.falling = false;
      this.fallV = 0;
      // Optional clamp(x, y) -> {x, y} that keeps feet planted on the text.
      this.groundClamp = null;
      this.paws = [];
      this.buildPaws();
    }

    setScale(s) {
      if (s === this.scale) return;
      this.scale = s;
      this.buildPaws();
    }

    buildPaws() {
      this.paws = Array.from({ length: 8 }, () => ({
        x: this.x,
        y: this.y,
        sx: this.x,
        sy: this.y,
        tx: this.x,
        ty: this.y,
        t: OPTS.speed,
        delay: 0,
        dur: OPTS.speed
      }));
      this.stepX = Math.round(this.x / OPTS.cellSize) * OPTS.cellSize;
      this.stepY = Math.round(this.y / OPTS.cellSize) * OPTS.cellSize;
      this.walk();
    }

    setTarget(x, y) {
      this.tx = x;
      this.ty = y;
    }

    lookAt() {}

    pet() {
      this.jumpV = 150 * this.scale;
      this.boost = Math.max(this.boost, 1.7);
    }

    // Springy squash-and-stretch "boink" when the spider is poked.
    boinkNow() {
      this.boink = 1;
    }

    // Grip lost on a hard scroll: drop, carrying a sliver of the scroll's kick.
    // The kick is signed — a fast scroll down flings it down, a fast scroll up
    // leaves it behind (flung up); gravity brings it back either way.
    startFall(v) {
      this.falling = true;
      this.fallV = v || 0;
      this.vx = 0;
      this.vy = this.fallV;
      this.boost = 1;
    }

    // Caught the text again: settle and re-plant the feet.
    land() {
      this.falling = false;
      this.fallV = 0;
      this.vy = 0;
      this.buildPaws();
    }

    // Reference walk(): fan the paws out around the body with a little jitter.
    walk() {
      const s = this.scale;
      const o = OPTS;
      const r = o.pawRadius * s;
      let ind = 0;

      // Airborne: the splayed pose is driven straight from update() — there is
      // nothing to re-plant while there is no text to grip.
      if (this.falling) return;

      const cols = Math.round(window.innerWidth / o.cellSize) + 1;
      const rows = Math.round(window.innerHeight / o.cellSize) + 1;
      for (let i = 0; i < 10; i++) {
        if (i % 5 === 0) continue;
        const theta = (i / 10) * TAU;
        const tx = random(this.x + cols * 0.5 + r * Math.sin(theta), r * o.pawRandomStep);
        const ty = random(this.y + rows * 0.5 + r * Math.cos(theta), r * o.pawRandomStep);
        const paw = this.paws[ind++];
        // The text is the only ground: plant the foot back on the nearest
        // text box if the fan pushed it out over empty page.
        const g = this.groundClamp && this.groundClamp(tx, ty);
        paw.sx = paw.x;
        paw.sy = paw.y;
        paw.tx = g ? g.x : tx;
        paw.ty = g ? g.y : ty;
        paw.t = 0;
        paw.delay = ((i + 2) % 4) * 0.1;
        paw.dur = o.speed;
      }
    }

    update(dt, speedFactor) {
      const s = this.scale;
      speedFactor = speedFactor || 1;

      if (this.falling) {
        // Grip is lost: gravity drags the body straight down the viewport.
        this.fallV += OPTS.gravity * dt;
        this.vx = 0;
        this.vy = this.fallV;
        this.y += this.fallV * dt;
      } else {
        // Travel toward the current target point.
        const dx = this.tx - this.x;
        const dy = this.ty - this.y;
        const dist = Math.hypot(dx, dy);
        const maxSpeed = this.maxSpeedBase * s * speedFactor * this.boost;

        let desVx = 0;
        let desVy = 0;
        if (dist > 0.5) {
          const sp = Math.min(maxSpeed, dist * 5);
          desVx = (dx / dist) * sp;
          desVy = (dy / dist) * sp;
        }
        this.vx = lerp(this.vx, desVx, clamp(dt * 9, 0, 1));
        this.vy = lerp(this.vy, desVy, clamp(dt * 9, 0, 1));
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        if (this.boost > 1) this.boost = Math.max(1, this.boost - dt * 1.2);
      }

      // Reference checkStep(): re-plant the paws whenever we cross a grid cell.
      const stepX = Math.round(this.x / OPTS.cellSize) * OPTS.cellSize;
      const stepY = Math.round(this.y / OPTS.cellSize) * OPTS.cellSize;
      if (stepX !== this.stepX || stepY !== this.stepY) this.walk();
      this.stepX = stepX;
      this.stepY = stepY;

      if (this.falling) {
        // Airborne: ease into a wide fan that streams upward as the fall
        // accelerates, so the silhouette reads as dropping, not sliding.
        const fr = OPTS.pawRadius * s * 1.7;
        const k = clamp(dt * 10, 0, 1);
        const lift = clamp(this.fallV * 0.06, 0, fr * 0.9);
        for (let i = 0; i < this.paws.length; i++) {
          const paw = this.paws[i];
          const slot = i < 4 ? i + 1 : i + 2; // the fan slots walk() would use
          const theta = (slot / 10) * TAU;
          const tx = this.x + fr * Math.sin(theta);
          const ty = this.y + fr * Math.cos(theta) - fr * 0.35 - lift;
          paw.x = lerp(paw.x, tx, k);
          paw.y = lerp(paw.y, ty, k);
        }
      } else {
        // Advance the paw tweens (gsap power3.out + staggered delay).
        for (let i = 0; i < this.paws.length; i++) {
          const paw = this.paws[i];
          paw.t += dt;
          const p = clamp((paw.t - paw.delay) / paw.dur, 0, 1);
          const e = easeOutCubic(p);
          paw.x = lerp(paw.sx, paw.tx, e);
          paw.y = lerp(paw.sy, paw.ty, e);
        }
      }

      // Poke bounce.
      if (this.jump !== 0 || this.jumpV !== 0) {
        this.jumpV += (-this.jump * 90 - this.jumpV * 6) * dt;
        this.jump += this.jumpV * dt;
        if (Math.abs(this.jump) < 0.05 && Math.abs(this.jumpV) < 0.05) {
          this.jump = 0;
          this.jumpV = 0;
        }
      }

      // Decay the poke "boink" spring.
      if (this.boink > 0) this.boink = Math.max(0, this.boink - dt * 2.6);
    }

    // Static shadow under each leg: a single soft quadratic echo of the leg.
    paintShadow(ctx, bx, by, s) {
      const o = OPTS;
      ctx.save();
      ctx.lineWidth = Math.max(1, 1 * s);
      ctx.strokeStyle = this.shadow;

      for (let i = 0; i < this.paws.length; i++) {
        const p = this.paws[i];
        const x2 = lerp(bx, p.x, 0.5);
        const y2 = lerp(by + this.jump, p.y, o.shadowY);
        const y0 = by + o.bodyHeight * s;
        this.shadowStroke(ctx, bx, y0, x2, y2, p.x, p.y);
      }

      ctx.restore();
    }

    shadowStroke(ctx, x0, y0, cx, cy, x1, y1) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    }

    draw(ctx) {
      const s = this.scale;
      const o = OPTS;
      let bx = this.x - o.spiderOffsetX * s;
      let by = this.y - o.spiderOffsetY * s;
      // The body also lives on the text, not on the empty page around it — but
      // while falling there is no text to stand on, so it drops freely.
      if (!this.falling) {
        const gb = this.groundClamp && this.groundClamp(bx, by);
        if (gb) {
          bx = gb.x;
          by = gb.y;
        }
      }

      ctx.save();
      ctx.lineWidth = Math.max(1, 1 * s);

      // Poke "boink": squash the whole spider about its body, springing back.
      if (this.boink > 0) {
        const sq = Math.cos(this.boink * Math.PI * 4) * this.boink * 0.34;
        ctx.translate(bx, by);
        ctx.scale(1 + sq, 1 - sq);
        ctx.translate(-bx, -by);
      }

      // Leg shadows.
      this.paintShadow(ctx, bx, by, s);

      // Legs.
      ctx.strokeStyle = this.ink;
      for (let i = 0; i < this.paws.length; i++) {
        const p = this.paws[i];
        ctx.beginPath();
        ctx.moveTo(bx, by + this.jump);
        const x1 = lerp(bx, p.x, 0.5);
        const y1 = lerp(by + this.jump, p.y - o.pawHeight * s, 0.5);
        ctx.quadraticCurveTo(x1, y1, p.x, p.y);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  NS.Spider = Spider;
})();
