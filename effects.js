export class EffectsEngine {
  constructor(width = 1280, height = 720) {
    this.w = width;
    this.h = height;
    this.time = 0;

    // Batch-drawn snowfall & wind motes
    this.snow = Array.from({ length: 70 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 28 + Math.random() * 52,
      vx: 14 + Math.random() * 34,
      r: 1 + Math.random() * 2.1,
    }));

    this.motes = Array.from({ length: 36 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 18 + Math.random() * 38,
      vx: 95 + Math.random() * 140,
    }));

    // Ice-crack burst particles
    this.iceParticles = [];
    // EMP jagged arc bolts
    this.empArcs = [];
    // Level transition sweep (0..1 active)
    this.sweepProgress = 0;
    this.sweepActive = false;
  }

  triggerSweep() {
    this.sweepProgress = 0;
    this.sweepActive = true;
  }

  spawnIceCrack(x, y, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 150;
      this.iceParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 3 + Math.random() * 5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  spawnEmpArc(cx, cy, radius = 110, bolts = 6) {
    for (let b = 0; b < bolts; b++) {
      const angle = (b * Math.PI * 2) / bolts + Math.random() * 0.4;
      const pts = [];
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const d = (s / steps) * radius;
        const jitter = s === 0 ? 0 : (Math.random() - 0.5) * 18;
        pts.push({
          x: cx + Math.cos(angle) * d + Math.cos(angle + Math.PI / 2) * jitter,
          y: cy + Math.sin(angle) * d + Math.sin(angle + Math.PI / 2) * jitter,
        });
      }
      this.empArcs.push({ pts, life: 0.28, maxLife: 0.28 });
    }
  }

  update(dt) {
    this.time += dt;

    for (const s of this.snow) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x > this.w + 6) s.x = -6;
      if (s.y > this.h + 6) s.y = -6;
    }

    for (const m of this.motes) {
      m.x += m.vx * dt;
      if (m.x > this.w + m.len) {
        m.x = -m.len;
        m.y = Math.random() * this.h;
      }
    }

    for (let i = this.iceParticles.length - 1; i >= 0; i--) {
      const p = this.iceParticles[i];
      p.life -= dt;
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.iceParticles.splice(i, 1);
    }

    for (let i = this.empArcs.length - 1; i >= 0; i--) {
      this.empArcs[i].life -= dt;
      if (this.empArcs[i].life <= 0) this.empArcs.splice(i, 1);
    }

    if (this.sweepActive) {
      this.sweepProgress += dt * 1.9;
      if (this.sweepProgress >= 1) {
        this.sweepActive = false;
        this.sweepProgress = 0;
      }
    }
  }

  /**
   * Batch-drawn snowfall, wind motes, and subtle background turbine silhouettes (no heavy blurs).
   */
  renderBackdrop(ctx, enabled = true) {
    // Distant spinning turbine silhouettes
    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.08)";
    ctx.lineWidth = 5;
    const turbines = [
      { x: 180, y: 170, r: 95, speed: 0.45 },
      { x: 1110, y: 200, r: 115, speed: -0.35 },
    ];
    for (const t of turbines) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(this.time * t.speed);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * t.r, Math.sin(a) * t.r);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    if (!enabled) return;

    // Batch-drawn wind motes (single stroke call)
    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const m of this.motes) {
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + m.len, m.y);
    }
    ctx.stroke();

    // Batch-drawn snowfall (single fill call)
    ctx.fillStyle = "rgba(224, 242, 254, 0.55)";
    ctx.beginPath();
    for (const s of this.snow) {
      ctx.moveTo(s.x + s.r, s.y);
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  /**
   * Animated airflow chevrons along a horizontal or vertical pipe segment.
   */
  drawFlowChevrons(ctx, x1, y1, x2, y2, count = 6, speed = 70) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const t = ((this.time * speed) / dist + i / count) % 1;
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-6, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-6, 5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Foreground ice-crack particles, EMP arcs, and level transition sweep.
   */
  renderForeground(ctx) {
    // Ice-crack shards
    if (this.iceParticles.length > 0) {
      ctx.save();
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      for (const p of this.iceParticles) {
        const s = p.size * Math.max(0.2, p.life / p.maxLife);
        ctx.rect(p.x - s / 2, p.y - s / 2, s, s);
      }
      ctx.fill();
      ctx.restore();
    }

    // EMP arcs
    if (this.empArcs.length > 0) {
      ctx.save();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const arc of this.empArcs) {
        const pts = arc.pts;
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Crisp diagonal level transition sweep (zero blur)
    if (this.sweepActive) {
      const x = -this.w * 0.4 + this.sweepProgress * (this.w * 1.8);
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
      ctx.beginPath();
      ctx.moveTo(x - 160, 0);
      ctx.lineTo(x + 160, 0);
      ctx.lineTo(x + 20, this.h);
      ctx.lineTo(x - 300, this.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
