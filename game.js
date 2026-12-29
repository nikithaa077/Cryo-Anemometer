export const GAME_STATES = Object.freeze({
  START: "start",
  STORY: "story",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "levelcomplete",
  VICTORY: "victory",
  GAME_OVER: "gameOver",
});

const VALID_STATES = new Set(Object.values(GAME_STATES));

export class Game {
  constructor(canvas, { onStateChange } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onStateChange = onStateChange;

    this.logicalWidth = 1280;
    this.logicalHeight = 720;

    this.state = GAME_STATES.START;
    this.level = 1;
    this.maxLevels = 4;

    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;
    this.playTime = 0;
    this.dt = 0;

    this.particlesEnabled = true;
    this.particles = this.createParticles(64);

    this.boundLoop = this.loop.bind(this);
    this.boundResize = this.resize.bind(this);
  }

  createParticles(count) {
    return Array.from({ length: count }, () => ({
      x: Math.random() * this.logicalWidth,
      y: Math.random() * this.logicalHeight,
      vx: 18 + Math.random() * 48,
      vy: 6 + Math.random() * 18,
      radius: 1 + Math.random() * 2.4,
      alpha: 0.18 + Math.random() * 0.5,
    }));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resize();
    window.addEventListener("resize", this.boundResize);
    this.lastTime = 0;
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("resize", this.boundResize);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));

    const scaleX = this.canvas.width / this.logicalWidth;
    const scaleY = this.canvas.height / this.logicalHeight;
    this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  }

  setState(nextState, context = {}) {
    if (!VALID_STATES.has(nextState)) {
      console.warn(`[Game] Unknown state: ${nextState}`);
      return false;
    }

    const prevState = this.state;
    if (prevState === nextState && !context.force) return false;

    this.state = nextState;
    this.onStateChange?.(nextState, prevState, {
      level: this.level,
      playTime: this.playTime,
      ...context,
    });
    return true;
  }

  startGame(level = 1) {
    this.level = level;
    this.playTime = 0;
    this.setState(GAME_STATES.PLAYING, { force: true });
  }

  showStory(level = this.level) {
    this.level = level;
    this.setState(GAME_STATES.STORY);
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.setState(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.setState(GAME_STATES.PLAYING);
    }
  }

  completeLevel() {
    if (this.level >= this.maxLevels) {
      this.setState(GAME_STATES.VICTORY);
    } else {
      this.setState(GAME_STATES.LEVEL_COMPLETE);
    }
  }

  nextLevel() {
    if (this.level < this.maxLevels) {
      this.level += 1;
      this.playTime = 0;
      this.setState(GAME_STATES.PLAYING, { force: true });
    } else {
      this.setState(GAME_STATES.VICTORY);
    }
  }

  triggerGameOver() {
    this.setState(GAME_STATES.GAME_OVER);
  }

  returnToStart() {
    this.setState(GAME_STATES.START);
  }

  setParticlesEnabled(enabled) {
    this.particlesEnabled = Boolean(enabled);
  }

  loop(timestamp) {
    if (!this.running) return;

    if (!this.lastTime) this.lastTime = timestamp;
    const rawDt = (timestamp - this.lastTime) / 1000;
    this.dt = Math.min(0.05, Math.max(0, rawDt));
    this.lastTime = timestamp;

    this.update(this.dt);
    this.render(this.ctx);

    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  update(dt) {
    if (this.state === GAME_STATES.PAUSED) return;

    this.elapsed += dt;

    if (this.state === GAME_STATES.PLAYING) {
      this.playTime += dt;
    }

    if (this.particlesEnabled) {
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt + Math.sin(this.elapsed * 1.4 + p.x * 0.01) * 6 * dt;

        if (p.x > this.logicalWidth + 10) p.x = -10;
        if (p.y > this.logicalHeight + 10) p.y = -10;
      }
    }
  }

  render(ctx) {
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Deep cryogenic gradient background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 80, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, "#0f2942");
    bg.addColorStop(0.55, "#071626");
    bg.addColorStop(1, "#040a12");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal cryo wind streaks
    ctx.strokeStyle = "rgba(125, 211, 252, 0.06)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const y = 90 + i * 108;
      const offset = ((this.elapsed * (35 + i * 12)) % (w + 240)) - 120;
      ctx.beginPath();
      ctx.moveTo(offset, y);
      ctx.lineTo(offset + 140, y);
      ctx.stroke();
    }

    // Drifting frost particles
    if (this.particlesEnabled) {
      for (const p of this.particles) {
        ctx.fillStyle = `rgba(200, 238, 255, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
      this.renderActiveStage(ctx, w, h);
    }

    if (this.state !== GAME_STATES.START && this.state !== GAME_STATES.PLAYING) {
      this.renderStateBanner(ctx, w, h);
    }
  }

  renderActiveStage(ctx, w, h) {
    ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(224, 242, 254, 0.9)";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Sector ${String(this.level).padStart(2, "0")} — Stage Active`, w / 2, h / 2 - 14);

    ctx.fillStyle = "rgba(148, 179, 200, 0.8)";
    ctx.font = "400 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `t = ${this.playTime.toFixed(1)}s  |  State: ${this.state}  |  Press ESC or click MENU`,
      w / 2,
      h / 2 + 18
    );
  }

  renderStateBanner(ctx, w, h) {
    ctx.fillStyle = "rgba(4, 10, 18, 0.45)";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.state.toUpperCase(), w / 2, h / 2);
  }
}
