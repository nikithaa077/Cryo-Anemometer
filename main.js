import { initMenu } from "./menu.js";

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const state = {
  elapsed: 0,
  lastTime: 0,
  mode: "menu", // "menu" | "playing"
  activeLevel: 1,
  particlesEnabled: true,
  particles: [],
};

function createParticles(count = 64) {
  return Array.from({ length: count }, () => ({
    x: Math.random() * LOGICAL_WIDTH,
    y: Math.random() * LOGICAL_HEIGHT,
    vx: 18 + Math.random() * 48,
    vy: 6 + Math.random() * 18,
    radius: 1 + Math.random() * 2.4,
    alpha: 0.18 + Math.random() * 0.5,
  }));
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));

  const scaleX = canvas.width / LOGICAL_WIDTH;
  const scaleY = canvas.height / LOGICAL_HEIGHT;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
}

function update(dt) {
  state.elapsed += dt;

  if (state.particlesEnabled) {
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt + Math.sin(state.elapsed * 1.4 + p.x * 0.01) * 6 * dt;

      if (p.x > LOGICAL_WIDTH + 10) p.x = -10;
      if (p.y > LOGICAL_HEIGHT + 10) p.y = -10;
    }
  }
}

function render(ctx) {
  // Deep cryogenic gradient background
  const bg = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.42,
    80,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    LOGICAL_WIDTH * 0.65
  );
  bg.addColorStop(0, "#0f2942");
  bg.addColorStop(0.55, "#071626");
  bg.addColorStop(1, "#040a12");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle horizontal cryo wind streaks
  ctx.strokeStyle = "rgba(125, 211, 252, 0.06)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = 90 + i * 108;
    const offset = ((state.elapsed * (35 + i * 12)) % (LOGICAL_WIDTH + 240)) - 120;
    ctx.beginPath();
    ctx.moveTo(offset, y);
    ctx.lineTo(offset + 140, y);
    ctx.stroke();
  }

  // Drifting frost particles
  if (state.particlesEnabled) {
    for (const p of state.particles) {
      ctx.fillStyle = `rgba(200, 238, 255, ${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Active gameplay placeholder view
  if (state.mode === "playing") {
    ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_WIDTH / 2, 0);
    ctx.lineTo(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT);
    ctx.moveTo(0, LOGICAL_HEIGHT / 2);
    ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT / 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(224, 242, 254, 0.9)";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Sector ${String(state.activeLevel).padStart(2, "0")} — Stage Active`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 14);

    ctx.fillStyle = "rgba(148, 179, 200, 0.8)";
    ctx.font = "400 15px system-ui, -apple-system, sans-serif";
    ctx.fillText("Press ESC or click MENU to return to the Main Menu", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 18);
  }
}

function loop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
  state.lastTime = timestamp;

  update(dt);
  render(ctx);

  requestAnimationFrame(loop);
}

function init() {
  state.particles = createParticles();
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  initMenu({
    onPlay: (level) => {
      state.activeLevel = level;
      state.mode = "playing";
    },
    onSelectLevel: (level) => {
      state.activeLevel = level;
    },
    onSettingChange: (key, value) => {
      if (key === "particles") state.particlesEnabled = Boolean(value);
    },
  });

  requestAnimationFrame(loop);
}

init();
