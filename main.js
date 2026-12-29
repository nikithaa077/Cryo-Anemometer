import { Game, GAME_STATES } from "./game.js";
import { initMenu } from "./menu.js";
import { initTutorial } from "./tutorial.js";

const canvas = document.getElementById("stage");

const game = new Game(canvas, {
  onStateChange: (nextState) => {
    document.body.dataset.gameState = nextState;
  },
});

initMenu({
  onPlay: (level) => {
    game.startGame(level);
  },
  onSelectLevel: (level) => {
    game.level = level;
  },
  onSettingChange: (key, value) => {
    if (key === "particles") {
      game.setParticlesEnabled(value);
    }
  },
});

// Expose game instance for debugging / quick state inspection
window.cryoGame = game;
window.GAME_STATES = GAME_STATES;

initTutorial();

game.start();
