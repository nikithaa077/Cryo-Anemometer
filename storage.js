const SAVE_KEY = "cryo_anemometer_save_v1";

const DEFAULT_SAVE = {
  unlockedLevel: 1,
  completedLevels: {},
  bestScores: {},
  bestTimes: {},
  stars: {},
  audio: {
    musicVolume: 0.45,
    sfxVolume: 0.7,
    musicMuted: false,
    sfxMuted: false,
  },
  visuals: {
    particles: true,
    glow: true,
  },
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      audio: { ...DEFAULT_SAVE.audio, ...(parsed.audio ?? {}) },
      visuals: { ...DEFAULT_SAVE.visuals, ...(parsed.visuals ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordLevelResult(level, { score, stars, time }) {
  const save = loadSave();
  save.completedLevels[level] = true;
  if (level < 5) {
    save.unlockedLevel = Math.max(save.unlockedLevel, level + 1);
  }
  if (save.bestScores[level] == null || score > save.bestScores[level]) {
    save.bestScores[level] = Math.round(score);
  }
  if (save.bestTimes[level] == null || time < save.bestTimes[level]) {
    save.bestTimes[level] = Number(time.toFixed(1));
  }
  if (save.stars[level] == null || stars > save.stars[level]) {
    save.stars[level] = stars;
  }
  writeSave(save);
  return save;
}

export function updateSettingsSave({ audio, visuals }) {
  const save = loadSave();
  if (audio) save.audio = { ...save.audio, ...audio };
  if (visuals) save.visuals = { ...save.visuals, ...visuals };
  writeSave(save);
  return save;
}

export function resetAllProgress() {
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem("cryo_unlocked_level");
  return structuredClone(DEFAULT_SAVE);
}
