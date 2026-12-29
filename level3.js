import { CupRotor, FrostValve } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";
import { MovingIceBarrier, RotatingWindBlocks } from "./obstacles.js";

export class Level3 {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720, { onComplete, onGameOver } = {}) {
    this.canvas = canvas;
    this.w = logicalWidth;
    this.h = logicalHeight;
    this.onComplete = onComplete;
    this.onGameOver = onGameOver;

    // 4 Towers spaced across the frozen wind tunnel
    const configs = [
      { tx: 210, target: 48, rpm: 36, valve: 0.42 },
      { tx: 495, target: 58, rpm: 140, valve: 0.78 },
      { tx: 785, target: 52, rpm: 40, valve: 0.38 },
      { tx: 1070, target: 64, rpm: 150, valve: 0.85 },
    ];

    this.nodes = configs.map((c) => {
      const rotor = new CupRotor(c.tx, 435, 50);
      const valve = new FrostValve(c.tx, 560, 38);
      const tower = new AnemometerTower(c.tx, 255);
      rotor.targetRpm = c.rpm;
      valve.targetOpenness = c.valve;
      return { rotor, valve, tower, target: c.target, leakRate: 0.014 };
    });

    // Rotating air vents in the duct gaps
    this.vents = [
      new RotatingWindBlocks(352, 345, { radius: 42, blockSize: 16, count: 3, angularSpeed: 2.3 }),
      new RotatingWindBlocks(640, 345, { radius: 42, blockSize: 16, count: 4, angularSpeed: -1.9 }),
      new RotatingWindBlocks(928, 345, { radius: 42, blockSize: 16, count: 3, angularSpeed: 2.5 }),
    ];

    // Moving wind barriers
    this.barriers = [
      new MovingIceBarrier(310, 145, 84, 18, { endX: 540, endY: 145, speed: 1.5, phase: 0 }),
      new MovingIceBarrier(740, 145, 84, 18, { endX: 970, endY: 145, speed: 1.5, phase: Math.PI }),
    ];

    this.timeLimit = 135;
    this.timeLeft = this.timeLimit;
    this.holdTime = 0;
    this.holdGoal = 3.0;
    this.completed = false;
    this.failed = false;
    this.time = 0;
    this.activeDrag = null;

    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onWheel = this.handleWheel.bind(this);
  }

  attach() {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  detach() {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }

  reset() {
    const start = [
      { rpm: 36, valve: 0.42 },
      { rpm: 140, valve: 0.78 },
      { rpm: 40, valve: 0.38 },
      { rpm: 150, valve: 0.85 },
    ];
    this.nodes.forEach((n, i) => {
      n.rotor.targetRpm = start[i].rpm;
      n.valve.targetOpenness = start[i].valve;
    });
    this.timeLeft = this.timeLimit;
    this.holdTime = 0;
    this.completed = false;
    this.failed = false;
    this.time = 0;
  }

  toLogicalCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.w,
      y: ((e.clientY - rect.top) / rect.height) * this.h,
    };
  }

  handlePointerDown(e) {
    const { x, y } = this.toLogicalCoords(e);
    for (const n of this.nodes) {
      if (n.rotor.onPointerDown(x, y)) {
        this.activeDrag = n.rotor;
        return;
      }
      if (n.valve.onPointerDown(x, y)) {
        this.activeDrag = n.valve;
        return;
      }
    }
  }

  handlePointerMove(e) {
    const { x, y } = this.toLogicalCoords(e);
    for (const n of this.nodes) {
      n.rotor.onPointerMove(x, y);
      n.valve.onPointerMove(x, y);
    }
  }

  handlePointerUp() {
    if (this.activeDrag) {
      this.activeDrag.onPointerUp();
      this.activeDrag = null;
    }
  }

  handleWheel(e) {
    e.preventDefault();
    const { x, y } = this.toLogicalCoords(e);
    const dir = e.deltaY < 0 ? 1 : -1;
    for (const n of this.nodes) {
      if (n.valve.hitTest(x, y)) {
        n.valve.adjust(dir * 0.08);
        return;
      }
      if (n.rotor.hitTest(x, y)) {
        n.rotor.adjustRpm(dir * 12);
        return;
      }
    }
  }

  update(dt) {
    if (this.completed || this.failed) return;
    this.time += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.timeLeft <= 0) {
      this.failed = true;
      this.onGameOver?.();
      return;
    }

    for (const v of this.vents) v.update(dt, this.time);
    for (const b of this.barriers) b.update(dt, this.time);

    let balancedCount = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      // Subtle leaky bypass valve drift
      const leakDir = i % 2 === 0 ? -1 : 1;
      n.valve.adjust(leakDir * n.leakRate * dt);

      n.rotor.update(dt, 0.35 + n.valve.openness * 0.95);
      n.valve.update(dt);
      n.tower.update(dt, {
        rotorRpm: n.rotor.currentRpm,
        valveOpenness: n.valve.openness,
        targetPressure: n.target,
        level: 3,
      });

      if (n.tower.telemetry.status.key === "balanced") balancedCount += 1;
    }

    if (balancedCount === 4) {
      this.holdTime += dt;
      if (this.holdTime >= this.holdGoal) {
        this.completed = true;
        this.onComplete?.();
      }
    } else {
      this.holdTime = Math.max(0, this.holdTime - dt * 1.4);
    }
  }

  render(ctx) {
    // Connected wind pathway / duct pipe linking all 4 towers
    ctx.save();
    ctx.fillStyle = "rgba(14, 165, 233, 0.12)";
    ctx.fillRect(140, 315, 1000, 60);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(140, 315, 1000, 60);

    // Animated airflow dashes inside the duct
    ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -this.time * 110;
    ctx.beginPath();
    ctx.moveTo(150, 345);
    ctx.lineTo(1130, 345);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Moving barriers & rotating air vents
    for (const b of this.barriers) b.render(ctx);
    for (const v of this.vents) v.render(ctx);

    // 4 Towers, rotors & leaky bypass valves
    for (const n of this.nodes) {
      n.rotor.render(ctx);
      n.valve.render(ctx);
      n.tower.render(ctx);
    }

    // Header banner & 135s timer
    const balancedCount = this.nodes.filter((n) => n.tower.telemetry.status.key === "balanced").length;
    ctx.fillStyle = "rgba(6, 18, 32, 0.85)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.4)";
    ctx.beginPath();
    ctx.roundRect(this.w / 2 - 290, 16, 580, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = balancedCount === 4 ? "#86efac" : "#e0f2fe";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const mm = String(Math.floor(this.timeLeft / 60)).padStart(2, "0");
    const ss = String(Math.floor(this.timeLeft % 60)).padStart(2, "0");
    ctx.fillText(
      balancedCount === 4
        ? `ALL 4 TOWERS BALANCED — HOLD ${this.holdTime.toFixed(1)} / ${this.holdGoal.toFixed(1)}s  |  ${mm}:${ss}`
        : `Level 3: Frozen Wind Tunnel · Balanced: ${balancedCount} / 4  |  Timer: ${mm}:${ss}`,
      this.w / 2,
      36
    );
  }
}
