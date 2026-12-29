import { CupRotor, FrostValve } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";

export class Level4 {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720, { onComplete } = {}) {
    this.canvas = canvas;
    this.w = logicalWidth;
    this.h = logicalHeight;
    this.onComplete = onComplete;

    const configs = [
      { tx: 165, target: 46, rpm: 38, valve: 0.4 },
      { tx: 402, target: 56, rpm: 138, valve: 0.78 },
      { tx: 640, target: 64, rpm: 44, valve: 0.45 },
      { tx: 878, target: 54, rpm: 146, valve: 0.82 },
      { tx: 1115, target: 60, rpm: 42, valve: 0.36 },
    ];

    this.nodes = configs.map((c) => {
      const rotor = new CupRotor(c.tx, 435, 44);
      const valve = new FrostValve(c.tx, 555, 34);
      const tower = new AnemometerTower(c.tx, 250);
      rotor.targetRpm = c.rpm;
      valve.targetOpenness = c.valve;
      return {
        rotor,
        valve,
        tower,
        target: c.target,
        shutdownTimer: 0, // localized temporary control shutdown
      };
    });

    // Escalating EMP storm state
    this.empCycleCount = 0;
    this.empInterval = 11.5;
    this.empCountdown = this.empInterval;
    this.empFlashTimer = 0;
    this.switchLockoutTimer = 0;

    // 5-second hold objective
    this.holdTime = 0;
    this.holdGoal = 5.0;
    this.completed = false;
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
      { rpm: 38, valve: 0.4 },
      { rpm: 138, valve: 0.78 },
      { rpm: 44, valve: 0.45 },
      { rpm: 146, valve: 0.82 },
      { rpm: 42, valve: 0.36 },
    ];
    this.nodes.forEach((n, i) => {
      n.rotor.targetRpm = start[i].rpm;
      n.valve.targetOpenness = start[i].valve;
      n.shutdownTimer = 0;
    });
    this.empCycleCount = 0;
    this.empInterval = 11.5;
    this.empCountdown = this.empInterval;
    this.empFlashTimer = 0;
    this.switchLockoutTimer = 0;
    this.holdTime = 0;
    this.completed = false;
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
    if (this.switchLockoutTimer > 0) return;
    const { x, y } = this.toLogicalCoords(e);
    for (const n of this.nodes) {
      if (n.shutdownTimer > 0) continue;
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
    if (this.switchLockoutTimer > 0) return;
    const { x, y } = this.toLogicalCoords(e);
    const dir = e.deltaY < 0 ? 1 : -1;
    for (const n of this.nodes) {
      if (n.shutdownTimer > 0) continue;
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

  triggerEmpPulse() {
    this.empCycleCount += 1;
    this.empFlashTimer = 0.55;
    this.switchLockoutTimer = 1.6;
    this.empInterval = Math.max(6.0, 11.5 - this.empCycleCount * 1.1);
    this.empCountdown = this.empInterval;

    // Shut down 1-2 localized nodes temporarily
    const targetIdx = Math.floor(Math.random() * this.nodes.length);
    this.nodes[targetIdx].shutdownTimer = 3.2;
    this.nodes[targetIdx].rotor.adjustRpm((Math.random() > 0.5 ? 1 : -1) * 28);
  }

  update(dt) {
    if (this.completed) return;
    this.time += dt;

    if (this.empFlashTimer > 0) this.empFlashTimer = Math.max(0, this.empFlashTimer - dt);
    if (this.switchLockoutTimer > 0) this.switchLockoutTimer = Math.max(0, this.switchLockoutTimer - dt);

    this.empCountdown -= dt;
    if (this.empCountdown <= 0) {
      this.triggerEmpPulse();
    }

    let balancedCount = 0;
    for (const n of this.nodes) {
      if (n.shutdownTimer > 0) n.shutdownTimer = Math.max(0, n.shutdownTimer - dt);

      n.rotor.update(dt, 0.35 + n.valve.openness * 0.95);
      n.valve.update(dt);
      n.tower.update(dt, {
        rotorRpm: n.rotor.currentRpm,
        valveOpenness: n.valve.openness,
        targetPressure: n.target,
        level: 4,
      });

      if (n.tower.telemetry.status.key === "balanced") balancedCount += 1;
    }

    if (balancedCount === 5) {
      this.holdTime += dt;
      if (this.holdTime >= this.holdGoal) {
        this.completed = true;
        this.onComplete?.();
      }
    } else {
      this.holdTime = Math.max(0, this.holdTime - dt * 1.2);
    }
  }

  render(ctx) {
    // EMP flash tint
    if (this.empFlashTimer > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${this.empFlashTimer * 0.35})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    // 5 Towers & machinery
    for (const n of this.nodes) {
      n.rotor.render(ctx);
      n.valve.render(ctx);
      n.tower.render(ctx);

      if (n.shutdownTimer > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(127, 29, 29, 0.52)";
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(n.tower.x - 62, 380, 124, 215, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fecaca";
        ctx.font = "700 13px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("OFFLINE", n.tower.x, 480);
        ctx.fillText(`${n.shutdownTimer.toFixed(1)}s`, n.tower.x, 500);
        ctx.restore();
      }
    }

    // Header banner with EMP countdown & 5s hold objective
    const balancedCount = this.nodes.filter((n) => n.tower.telemetry.status.key === "balanced").length;
    ctx.fillStyle = "rgba(6, 18, 32, 0.88)";
    ctx.strokeStyle = this.switchLockoutTimer > 0 ? "#ef4444" : "rgba(125, 211, 252, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(this.w / 2 - 310, 16, 620, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.switchLockoutTimer > 0 ? "#fca5a5" : balancedCount === 5 ? "#86efac" : "#e0f2fe";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const msg =
      this.switchLockoutTimer > 0
        ? `SWITCH LOCKOUT ACTIVE — ${this.switchLockoutTimer.toFixed(1)}s`
        : balancedCount === 5
          ? `HOLD ALL 5 TOWERS: ${this.holdTime.toFixed(1)} / ${this.holdGoal.toFixed(1)}s  |  Next EMP: ${this.empCountdown.toFixed(1)}s`
          : `Level 4: EMP Storm · Balanced: ${balancedCount} / 5  |  Next EMP: ${this.empCountdown.toFixed(1)}s`;
    ctx.fillText(msg, this.w / 2, 37);
  }
}
