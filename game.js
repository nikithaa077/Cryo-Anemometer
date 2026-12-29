import { MachineryController } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";
import { EnergySystem } from "./energy.js";
import { Level1 } from "./level1.js";
import { Level2 } from "./level2.js";
import { Level3 } from "./level3.js";
import { Level4 } from "./level4.js";
import { Level5 } from "./level5.js";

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
    this.maxLevels = 5;

    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;
    this.playTime = 0;
    this.dt = 0;

    this.particlesEnabled = true;
    this.particles = this.createParticles(64);
    this.machinery = new MachineryController(canvas, this.logicalWidth, this.logicalHeight);
    this.tower = new AnemometerTower(this.logicalWidth / 2, 345);
    this.energy = new EnergySystem(100);
    this.level1 = new Level1(canvas, this.logicalWidth, this.logicalHeight, {
      onComplete: () => this.completeLevel(),
    });
    this.level2 = new Level2(canvas, this.logicalWidth, this.logicalHeight, {
      onComplete: () => this.completeLevel(),
    });
    this.level3 = new Level3(canvas, this.logicalWidth, this.logicalHeight, {
      onComplete: () => this.completeLevel(),
      onGameOver: () => this.triggerGameOver(),
    });
    this.level4 = new Level4(canvas, this.logicalWidth, this.logicalHeight, {
      onComplete: () => this.completeLevel(),
    });
    this.level5 = new Level5(canvas, this.logicalWidth, this.logicalHeight, {
      onComplete: () => this.completeLevel(),
    });
    this.dockEl = document.getElementById("machinery-dock");
    this.bindDock();

    this.boundLoop = this.loop.bind(this);
    this.boundResize = this.resize.bind(this);
  }

  bindDock() {
    this.dockEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-machinery]");
      if (!btn) return;
      this.machinery.applyDockAction(btn.dataset.machinery);
    });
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
    this.machinery.attach();
    this.level1.attach();
    this.level2.attach();
    this.level3.attach();
    this.level4.attach();
    this.level5.attach();
    window.addEventListener("resize", this.boundResize);
    this.lastTime = 0;
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  stop() {
    this.running = false;
    this.machinery.detach();
    this.level1.detach();
    this.level2.detach();
    this.level3.detach();
    this.level4.detach();
    this.level5.detach();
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
    this.dockEl?.classList.toggle("hidden", nextState !== GAME_STATES.PLAYING);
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
    this.energy.reset();
    if (level === 1) this.level1.reset();
    if (level === 2) this.level2.reset();
    if (level === 3) this.level3.reset();
    if (level === 4) this.level4.reset();
    if (level === 5) this.level5.reset();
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
      if (this.level === 1) {
        this.level1.update(dt);
      } else if (this.level === 2) {
        this.level2.update(dt);
      } else if (this.level === 3) {
        this.level3.update(dt);
      } else if (this.level === 4) {
        this.level4.update(dt);
      } else if (this.level === 5) {
        this.level5.update(dt);
      } else {
        this.machinery.update(dt);
        this.tower.update(dt, {
          rotorRpm: this.machinery.rotor.currentRpm,
          valveOpenness: this.machinery.valve.openness,
          level: this.level,
        });
        this.energy.updateFromWind(dt, this.tower.telemetry);
        if (this.energy.depleted) {
          this.triggerGameOver();
        }
      }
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
    if (this.level === 1) {
      this.level1.render(ctx);
      this.energy.renderHudBar(ctx, 24, 20, 200, 16);
      return;
    }
    if (this.level === 2) {
      this.level2.render(ctx);
      this.energy.renderHudBar(ctx, 24, 20, 200, 16);
      return;
    }
    if (this.level === 3) {
      this.level3.render(ctx);
      this.energy.renderHudBar(ctx, 24, 20, 200, 16);
      return;
    }
    if (this.level === 4) {
      this.level4.render(ctx);
      this.energy.renderHudBar(ctx, 24, 20, 200, 16);
      return;
    }
    if (this.level === 5) {
      this.level5.render(ctx);
      this.energy.renderHudBar(ctx, 24, 20, 200, 16);
      return;
    }

    this.machinery.render(ctx);
    this.tower.render(ctx);
    this.energy.renderHudBar(ctx, 24, 48, 220, 16);

    ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      `SECTOR ${String(this.level).padStart(2, "0")}  |  t = ${this.playTime.toFixed(1)}s  |  Drag Rotor/Valve or Scroll Wheel`,
      24,
      22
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
