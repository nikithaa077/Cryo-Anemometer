const LEVEL_OBJECTIVES = {
  1: "Balance both towers and hold GREEN for 3.0s",
  2: "Balance all 3 towers and shield EMP surges (3.0s hold)",
  3: "Stabilize 4 tunnel towers before the 135s timer expires",
  4: "Survive EMP storm lockouts and hold 5 towers for 5.0s",
  5: "Synchronize all 6 fluctuating towers to restore the Cryo Core",
};

export function createHud({ onPause, onRestart, onSettings, onMuteToggle }) {
  const hud = document.getElementById("game-hud");
  if (!hud) return null;

  const objectiveEl = document.getElementById("hud-objective");
  const chipsEl = document.getElementById("hud-tower-chips");
  const targetEl = document.getElementById("hud-target-range");
  const windBarEl = document.getElementById("hud-wind-bar");
  const energyBarEl = document.getElementById("hud-energy-bar");
  const timerEl = document.getElementById("hud-timer");
  const empEl = document.getElementById("hud-emp");
  const scoreEl = document.getElementById("hud-score");
  const starsEl = document.getElementById("hud-stars");

  const pauseBtn = document.getElementById("hud-btn-pause");
  const restartBtn = document.getElementById("hud-btn-restart");
  const settingsBtn = document.getElementById("hud-btn-settings");
  const muteBtn = document.getElementById("hud-btn-mute");

  let muted = false;

  pauseBtn?.addEventListener("click", () => onPause?.());
  restartBtn?.addEventListener("click", () => onRestart?.());
  settingsBtn?.addEventListener("click", () => onSettings?.());
  muteBtn?.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "UNMUTE" : "MUTE";
    muteBtn.classList.toggle("is-muted", muted);
    onMuteToggle?.(muted);
  });

  function setVisible(visible) {
    hud.classList.toggle("hidden", !visible);
  }

  function update({
    level = 1,
    towers = [],
    energy = 100,
    timer = 0,
    empCountdown = null,
    score = 0,
    stars = 1,
    paused = false,
  }) {
    if (objectiveEl) {
      objectiveEl.textContent = `L${level}: ${LEVEL_OBJECTIVES[level] ?? "Balance all towers"}`;
    }

    if (pauseBtn) {
      pauseBtn.textContent = paused ? "RESUME" : "PAUSE";
    }

    // Per-tower wind chips
    if (chipsEl) {
      const html = towers
        .map((t, i) => {
          const tel = t.telemetry ?? t;
          const color = tel.status?.color ?? "#38bdf8";
          const pressure = Math.round(tel.pressure ?? 0);
          return `<span class="tower-chip" style="--chip-color:${color}">T${i + 1}: ${pressure} kPa</span>`;
        })
        .join("");
      if (chipsEl.innerHTML !== html) chipsEl.innerHTML = html;
    }

    // Target range summary
    if (targetEl && towers.length > 0) {
      const targets = towers.map((t) => Math.round((t.telemetry ?? t).target ?? 50));
      const minT = Math.min(...targets);
      const maxT = Math.max(...targets);
      targetEl.textContent = minT === maxT ? `Target: ${minT} kPa` : `Target: ${minT}–${maxT} kPa`;
    }

    // Average wind meter
    if (windBarEl && towers.length > 0) {
      const avgNorm =
        towers.reduce((sum, t) => sum + ((t.telemetry ?? t).normalized ?? 0), 0) / towers.length;
      windBarEl.style.width = `${Math.round(Math.min(1, avgNorm) * 100)}%`;
    }

    // Energy meter
    if (energyBarEl) {
      const pct = Math.round(Math.max(0, Math.min(100, energy)));
      energyBarEl.style.width = `${pct}%`;
      energyBarEl.style.background =
        pct > 55 ? "#22c55e" : pct > 25 ? "#facc15" : "#ef4444";
    }

    // Timer
    if (timerEl) {
      const mm = String(Math.floor(timer / 60)).padStart(2, "0");
      const ss = String(Math.floor(timer % 60)).padStart(2, "0");
      timerEl.textContent = `${mm}:${ss}`;
    }

    // EMP countdown
    if (empEl) {
      empEl.textContent = empCountdown !== null ? `EMP: ${empCountdown.toFixed(1)}s` : "EMP: —";
      empEl.classList.toggle("is-alert", empCountdown !== null && empCountdown <= 2.5);
    }

    if (scoreEl) scoreEl.textContent = String(Math.round(score));
    if (starsEl) {
      const s = Math.max(0, Math.min(3, stars));
      starsEl.textContent = "★".repeat(s) + "☆".repeat(3 - s);
    }
  }

  return { setVisible, update };
}
