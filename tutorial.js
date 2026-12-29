import { calculateWindSystem } from "./wind-system.js";

const STEPS = [
  {
    title: "1. Cup Rotor Control",
    desc: "Drag the rotor or scroll / press A & D to change its RPM and feel the angular momentum.",
    hint: "Goal: Drag or adjust the rotor RPM.",
  },
  {
    title: "2. Frost Valve Control",
    desc: "Drag vertically on the valve or press W / S (Space to pulse) to regulate cryogenic airflow.",
    hint: "Goal: Open or close the frost valve.",
  },
  {
    title: "3. Wind Gauge Balancing",
    desc: "Keep the tower gauge in the GREEN zone by balancing rotor speed and valve flow.",
    hint: "Blue = Low · Yellow = Near · Green = Balanced · Red = Overload",
  },
  {
    title: "4. Brittle Ice Fractures",
    desc: "Brittle ice tiles crack and shatter shortly after contact. Keep moving or click tiles to test!",
    hint: "Tip: Never linger on cracked ice.",
  },
  {
    title: "5. EMP Dodging",
    desc: "Periodic EMP rings sweep across the bay. Move the cryo probe with WASD / Arrow keys or mouse to dodge.",
    hint: "Tip: Watch the charge ring before each pulse.",
  },
  {
    title: "6. Mission Readiness",
    desc: "All core systems are calibrated: Rotors, Frost Valves, Wind Gauges, Ice Safety, and EMP Evasion.",
    hint: "Click Start Mission to enter Sector 01.",
  },
];

export function initTutorial() {
  const overlay = document.getElementById("overlay-howto");
  const canvas = document.getElementById("tutorial-canvas");
  const titleEl = document.getElementById("tut-step-title");
  const descEl = document.getElementById("tut-step-desc");
  const hintEl = document.getElementById("tut-step-hint");
  const progressEl = document.getElementById("tut-progress");
  const prevBtn = document.getElementById("tut-prev");
  const nextBtn = document.getElementById("tut-next");
  if (!overlay || !canvas) return null;

  const ctx = canvas.getContext("2d");
  const W = 560;
  const H = 220;
  canvas.width = W;
  canvas.height = H;

  let step = 0;
  let rafId = null;
  let lastTime = 0;
  let time = 0;
  let active = false;
  const keys = new Set();

  // Interactive mini-scene state
  const state = {
    rotorAngle: 0,
    rotorRpm: 60,
    valveOpen: 0.5,
    dragging: false,
    lastPointerY: 0,
    lastPointerAngle: 0,
    iceTiles: [],
    probe: { x: 110, y: H / 2, hitTimer: 0 },
    empRadius: 0,
    empTimer: 0,
  };

  function resetIceTiles() {
    state.iceTiles = Array.from({ length: 6 }, (_, i) => ({
      x: 68 + i * 74,
      y: H / 2 - 22,
      w: 62,
      h: 44,
      integrity: 1, // 1 = intact, < 0.6 cracked, 0 = broken
      cracking: false,
    }));
  }
  resetIceTiles();

  function renderUI() {
    const info = STEPS[step];
    titleEl.textContent = info.title;
    descEl.textContent = info.desc;
    hintEl.textContent = info.hint;
    progressEl.textContent = `STEP ${step + 1} / ${STEPS.length}`;
    prevBtn.disabled = step === 0;
    nextBtn.textContent = step === STEPS.length - 1 ? "Done" : "Next Step";
  }

  function setStep(idx) {
    step = Math.max(0, Math.min(STEPS.length - 1, idx));
    if (step === 3) resetIceTiles();
    if (step === 4) {
      state.empRadius = 0;
      state.empTimer = 0;
      state.probe.x = 120;
      state.probe.y = H / 2;
      state.probe.hitTimer = 0;
    }
    renderUI();
  }

  function toCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  }

  function onPointerDown(e) {
    const { x, y } = toCanvasCoords(e);
    state.dragging = true;
    state.lastPointerY = y;
    state.lastPointerAngle = Math.atan2(y - H / 2, x - W / 2);

    if (step === 3) {
      for (const tile of state.iceTiles) {
        if (x >= tile.x && x <= tile.x + tile.w && y >= tile.y && y <= tile.y + tile.h) {
          tile.cracking = true;
        }
      }
    } else if (step === 4) {
      state.probe.x = x;
      state.probe.y = y;
    }
  }

  function onPointerMove(e) {
    if (!state.dragging) return;
    const { x, y } = toCanvasCoords(e);
    if (step === 0 || step === 2) {
      const a = Math.atan2(y - H / 2, x - W / 2);
      let da = a - state.lastPointerAngle;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      state.rotorRpm = Math.max(-160, Math.min(160, state.rotorRpm + da * 100));
      state.lastPointerAngle = a;
    } else if (step === 1) {
      state.valveOpen = Math.max(0, Math.min(1, state.valveOpen + (state.lastPointerY - y) * 0.01));
      state.lastPointerY = y;
    } else if (step === 4) {
      state.probe.x = Math.max(18, Math.min(W - 18, x));
      state.probe.y = Math.max(18, Math.min(H - 18, y));
    }
  }

  function onPointerUp() {
    state.dragging = false;
  }

  function onWheel(e) {
    if (!active) return;
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    if (step === 1) {
      state.valveOpen = Math.max(0, Math.min(1, state.valveOpen + dir * 0.08));
    } else {
      state.rotorRpm = Math.max(-160, Math.min(160, state.rotorRpm + dir * 12));
    }
  }

  function update(dt) {
    time += dt;
    if (keys.has("a") || keys.has("arrowleft")) {
      if (step === 4) state.probe.x = Math.max(18, state.probe.x - 210 * dt);
      else state.rotorRpm = Math.max(-160, state.rotorRpm - 100 * dt);
    }
    if (keys.has("d") || keys.has("arrowright")) {
      if (step === 4) state.probe.x = Math.min(W - 18, state.probe.x + 210 * dt);
      else state.rotorRpm = Math.min(160, state.rotorRpm + 100 * dt);
    }
    if (keys.has("w") || keys.has("arrowup")) {
      if (step === 4) state.probe.y = Math.max(18, state.probe.y - 210 * dt);
      else state.valveOpen = Math.min(1, state.valveOpen + 0.75 * dt);
    }
    if (keys.has("s") || keys.has("arrowdown")) {
      if (step === 4) state.probe.y = Math.min(H - 18, state.probe.y + 210 * dt);
      else state.valveOpen = Math.max(0, state.valveOpen - 0.75 * dt);
    }

    state.rotorAngle += ((state.rotorRpm * Math.PI * 2) / 60) * dt;

    if (step === 3) {
      for (const tile of state.iceTiles) {
        if (tile.cracking && tile.integrity > 0) {
          tile.integrity = Math.max(0, tile.integrity - dt * 0.65);
        }
      }
    }

    if (step === 4) {
      if (state.probe.hitTimer > 0) state.probe.hitTimer = Math.max(0, state.probe.hitTimer - dt);
      state.empTimer += dt;
      const cycle = 2.4;
      const phase = state.empTimer % cycle;
      if (phase > 0.7) {
        state.empRadius = ((phase - 0.7) / (cycle - 0.7)) * 310;
        const dx = state.probe.x - W / 2;
        const dy = state.probe.y - H / 2;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dist - state.empRadius) < 10) {
          state.probe.hitTimer = 0.45;
        }
      } else {
        state.empRadius = 0;
      }
    }
  }

  function drawRotor(cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = state.rotorAngle + (i * Math.PI * 2) / 3;
      const ex = Math.cos(a) * r;
      const ey = Math.sin(a) * r;
      ctx.strokeStyle = "#bae6fd";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(ex, ey, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawValve(cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, -Math.PI / 2, -Math.PI / 2 + state.valveOpen * Math.PI * 2);
    ctx.stroke();

    ctx.rotate(state.valveOpen * Math.PI * 1.5);
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 16), Math.sin(a) * (r - 16));
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    ctx.fillStyle = "#061524";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";

    if (step === 0) {
      drawRotor(W / 2, H / 2 - 6, 58);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(`RPM: ${Math.round(state.rotorRpm)}`, W / 2, H - 16);
    } else if (step === 1) {
      drawValve(W / 2, H / 2 - 6, 56);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(`Valve: ${Math.round(state.valveOpen * 100)}% OPEN`, W / 2, H - 16);
    } else if (step === 2) {
      drawRotor(155, H / 2 - 6, 46);
      drawValve(405, H / 2 - 6, 44);
      const t = calculateWindSystem({ rotorRpm: state.rotorRpm, valveOpenness: state.valveOpen });
      const bx = W / 2 - 18;
      const by = 28;
      const bw = 36;
      const bh = 136;
      ctx.strokeStyle = t.status.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);
      const fh = Math.max(4, bh * t.normalized);
      ctx.fillStyle = t.status.color;
      ctx.fillRect(bx + 4, by + bh - fh + 4, bw - 8, Math.max(0, fh - 8));
      const targetY = by + bh - bh * (t.target / 100);
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(bx - 6, targetY);
      ctx.lineTo(bx + bw + 6, targetY);
      ctx.stroke();
      ctx.fillStyle = t.status.color;
      ctx.fillText(`${Math.round(t.pressure)} kPa · ${t.status.label}`, W / 2, H - 16);
    } else if (step === 3) {
      for (const tile of state.iceTiles) {
        if (tile.integrity <= 0) {
          ctx.strokeStyle = "rgba(125, 211, 252, 0.2)";
          ctx.strokeRect(tile.x, tile.y, tile.w, tile.h);
          continue;
        }
        ctx.fillStyle = tile.integrity < 0.65 ? "rgba(56, 189, 248, 0.32)" : "rgba(125, 211, 252, 0.65)";
        ctx.fillRect(tile.x, tile.y, tile.w, tile.h);
        if (tile.integrity < 0.95) {
          ctx.strokeStyle = "#e0f2fe";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tile.x + 12, tile.y + 4);
          ctx.lineTo(tile.x + tile.w * 0.5, tile.y + tile.h * 0.55);
          ctx.lineTo(tile.x + tile.w - 10, tile.y + tile.h - 6);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#bae6fd";
      ctx.fillText("Click any ice tile to trigger a fracture", W / 2, H - 18);
    } else if (step === 4) {
      // EMP emitter
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 10, 0, Math.PI * 2);
      ctx.fill();
      if (state.empRadius > 0) {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, state.empRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Player probe
      ctx.fillStyle = state.probe.hitTimer > 0 ? "#ef4444" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(state.probe.x, state.probe.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.fillText("Move probe with WASD / Arrows or click-drag", W / 2, H - 16);
    } else {
      ctx.fillStyle = "#22c55e";
      ctx.font = "700 22px system-ui, -apple-system, sans-serif";
      ctx.fillText("ALL SYSTEMS NOMINAL", W / 2, H / 2 - 8);
      ctx.fillStyle = "#bae6fd";
      ctx.font = "500 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("Ready to launch Cryo Anemometer", W / 2, H / 2 + 22);
    }
  }

  function loop(ts) {
    if (!active) return;
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (active) return;
    active = true;
    lastTime = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    active = false;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // Watch overlay active class
  const observer = new MutationObserver(() => {
    if (overlay.classList.contains("is-active")) startLoop();
    else stopLoop();
  });
  observer.observe(overlay, { attributes: true, attributeFilter: ["class"] });

  prevBtn.addEventListener("click", () => setStep(step - 1));
  nextBtn.addEventListener("click", () => {
    if (step === STEPS.length - 1) {
      overlay.querySelector("[data-close]")?.click();
    } else {
      setStep(step + 1);
    }
  });

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", (e) => {
    if (!active) return;
    keys.add(e.key.toLowerCase());
    if (e.code === "Space" && step === 1) {
      e.preventDefault();
      state.valveOpen = state.valveOpen > 0.5 ? 0.15 : 0.9;
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

  renderUI();
  return { setStep, startLoop, stopLoop };
}
