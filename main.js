const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const state = {
  elapsed: 0,
  lastTime: 0,
};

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
}

function render(ctx) {
  // Background
  ctx.fillStyle = "#111822";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle center crosshair guide
  ctx.strokeStyle = "rgba(130, 180, 255, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LOGICAL_WIDTH / 2, 0);
  ctx.lineTo(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT);
  ctx.moveTo(0, LOGICAL_HEIGHT / 2);
  ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT / 2);
  ctx.stroke();

  // Stage label
  ctx.fillStyle = "rgba(230, 237, 243, 0.85)";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Cryo Anemometer — 16:9 Stage Ready", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 14);

  ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Logical Resolution: ${LOGICAL_WIDTH} × ${LOGICAL_HEIGHT}  |  t = ${state.elapsed.toFixed(1)}s`,
    LOGICAL_WIDTH / 2,
    LOGICAL_HEIGHT / 2 + 20
  );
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
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  requestAnimationFrame(loop);
}

init();
