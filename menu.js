export function initMenu({ onPlay, onSelectLevel, onSettingChange }) {
  const stageContainer = document.querySelector(".stage-container");
  const mainMenu = document.getElementById("main-menu");
  const backHudBtn = document.getElementById("btn-back-menu");

  const overlays = {
    main: mainMenu,
    levels: document.getElementById("overlay-levels"),
    howto: document.getElementById("overlay-howto"),
    settings: document.getElementById("overlay-settings"),
    credits: document.getElementById("overlay-credits"),
  };

  let currentOverlay = "main";
  let inGame = false;

  function showOverlay(name) {
    Object.entries(overlays).forEach(([key, el]) => {
      if (!el) return;
      const isTarget = key === name;
      el.classList.toggle("is-active", isTarget);
      el.setAttribute("aria-hidden", String(!isTarget));
    });
    currentOverlay = name;
  }

  function enterGame(level = 1) {
    inGame = true;
    showOverlay(null);
    backHudBtn.classList.remove("hidden");
    onPlay?.(level);
  }

  function returnToMenu() {
    inGame = false;
    backHudBtn.classList.add("hidden");
    showOverlay("main");
  }

  // Primary menu actions
  mainMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;

    if (action === "play") {
      enterGame(1);
    } else if (overlays[action]) {
      showOverlay(action);
    }
  });

  // Close buttons on sub-overlays
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => showOverlay("main"));
  });

  const STORAGE_KEY = "cryo_unlocked_level";
  let unlockedLevel = Math.max(1, Math.min(5, Number(localStorage.getItem(STORAGE_KEY)) || 1));

  function syncLevelCards() {
    document.querySelectorAll("[data-level]").forEach((card) => {
      const level = Number(card.dataset.level) || 1;
      const locked = level > unlockedLevel;
      card.classList.toggle("is-locked", locked);
      card.setAttribute("aria-disabled", String(locked));
      const badge = card.querySelector(".level-badge");
      if (badge) badge.textContent = locked ? "LOCKED" : "UNLOCKED";
    });
  }

  function unlockLevel(level) {
    const next = Math.max(1, Math.min(5, level));
    if (next > unlockedLevel) {
      unlockedLevel = next;
      localStorage.setItem(STORAGE_KEY, String(unlockedLevel));
      syncLevelCards();
    }
  }

  // Level cards (prevent direct access to locked levels)
  document.querySelectorAll("[data-level]").forEach((card) => {
    card.addEventListener("click", () => {
      const level = Number(card.dataset.level) || 1;
      if (level > unlockedLevel) return;
      onSelectLevel?.(level);
      enterGame(level);
    });
  });

  syncLevelCards();

  // Return to menu HUD button
  backHudBtn.addEventListener("click", returnToMenu);

  // Settings controls
  const particlesToggle = document.getElementById("setting-particles");
  const glowToggle = document.getElementById("setting-glow");
  const audioSlider = document.getElementById("setting-audio");
  const windSlider = document.getElementById("setting-wind");

  particlesToggle?.addEventListener("change", () => {
    onSettingChange?.("particles", particlesToggle.checked);
  });

  glowToggle?.addEventListener("change", () => {
    stageContainer.classList.toggle("no-glow", !glowToggle.checked);
    onSettingChange?.("glow", glowToggle.checked);
  });

  audioSlider?.addEventListener("input", () => {
    onSettingChange?.("audio", Number(audioSlider.value));
  });

  windSlider?.addEventListener("input", () => {
    onSettingChange?.("wind", Number(windSlider.value));
  });

  // Escape key navigation
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (inGame) {
      returnToMenu();
    } else if (currentOverlay !== "main") {
      showOverlay("main");
    }
  });

  return {
    showOverlay,
    returnToMenu,
    unlockLevel,
    syncLevelCards,
    isMenuOpen: () => !inGame,
  };
}
