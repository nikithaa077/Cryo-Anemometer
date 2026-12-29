import { CupRotor, FrostValve } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";

export class Level5 {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720, { onComplete } = {}) {
    this.canvas = canvas;
    this.w = logicalWidth;
    this.h = logicalHeight;
    this.onComplete = onComplete;

    // 6 Fluctuating Towers arranged symmetrically around the central Cryo Core
    const configs = [
      { tx: 130, baseTarget: 46, phase: 0.0, rpm: 40, valve: 0.4 },
      { tx: 300, baseTarget: 56, phase: 1.1, rpm: 140, valve: 0.78 },
      { tx: 470, baseTarget: 62, phase: 2.2, rpm: 48, valve: 0.45 },
      { tx: 810, baseTarget: 52, phase: 3.3, rpm: 146, valve: 0.82 },
      { tx: 980, baseTarget: 58, phase: 4.4, rpm: 38, valve: 0.36 },
      { tx: 1150, baseTarget: 64, phase: 5.5, rpm: 136, valve: 0.75 },
    ];

    this.nodes = configs.map((c) => {
      const rotor = new CupRotor(c.tx, 445, 38);
      const valve = new FrostValve(c.tx, 560, 30);
      const tower = new AnemometerTower(c.tx, 255);
      rotor.targetRpm = c.rpm;
      valve.targetOpenness = c.valve;
      return {
        rotor,
        valve,
        tower,
        baseTarget: c.baseTarget,
        target: c.baseTarget,
        phase: c.phase,
      };
    });

    // Rapid EMP pulses
    this.empCountdown = 7.0;
    this.empFlash = 0;

    // Cryo Core finale
    this.coreX = logicalWidth / 2;
    this.coreY = 340;
    this.coreCharge = 0; // 0 to 1
    this.holdTime = 0;
    this.holdGoal = 3.0;
    this.restored = false;
    this.finaleTimer = 0;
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
    this.empCountdown = 7.0;
    this.empFlash = 0;
    this.coreCharge = 0;
    this.holdTime = 0;
    this.restored = false;
    this.finaleTimer = 0;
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
    if (this.restored) return;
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
    if (this.restored) return;
    const { x, y } = this.toLogicalCoords(e);
    const dir = e.deltaY < 0 ? 1 : -1;
    for (const n of this.nodes) {
      if (n.valve.hitTest(x, y)) {
        n.valve.adjust(dir * 0.1); // Advanced FrostValve precision step
        return;
      }
      if (n.rotor.hitTest(x, y)) {
        n.rotor.adjustRpm(dir * 14);
        return;
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.empFlash > 0) this.empFlash = Math.max(0, this.empFlash - dt);

    if (this.restored) {
      this.finaleTimer += dt;
      if (this.finaleTimer >= 3.2) {
        this.onComplete?.();
      }
      return;
    }

    // Rapid EMP pulses
    this.empCountdown -= dt;
    if (this.empCountdown <= 0) {
      this.empCountdown = 6.5;
      this.empFlash = 0.5;
      const idx = Math.floor(Math.random() * this.nodes.length);
      this.nodes[idx].rotor.adjustRpm((Math.random() > 0.5 ? 1 : -1) * 20);
    }

    let balancedCount = 0;
    for (const n of this.nodes) {
      // Fluctuating target pressure
      n.target = n.baseTarget + Math.sin(this.time * 0.55 + n.phase) * 4;

      n.rotor.update(dt, 0.35 + n.valve.openness * 0.95);
      n.valve.update(dt);
      n.tower.update(dt, {
        rotorRpm: n.rotor.currentRpm,
        valveOpenness: n.valve.openness,
        targetPressure: n.target,
        level: 5,
      });

      if (n.tower.telemetry.status.key === "balanced") balancedCount += 1;
    }

    const targetCharge = balancedCount / 6;
    this.coreCharge += (targetCharge - this.coreCharge) * (1 - Math.exp(-5 * dt));

    if (balancedCount === 6) {
      this.holdTime += dt;
      if (this.holdTime >= this.holdGoal) {
        this.restored = true;
        this.coreCharge = 1;
      }
    } else {
      this.holdTime = Math.max(0, this.holdTime - dt * 1.1);
    }
  }

  renderCore(ctx) {
    const cx = this.coreX;
    const cy = this.coreY;
    const r = 46 + this.coreCharge * 24 + Math.sin(this.time * 5) * 4;

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 2.1);
    if (this.restored) {
      glow.addColorStop(0, "rgba(224, 242, 254, 0.95)");
      glow.addColorStop(0.35, "rgba(34, 197, 94, 0.7)");
      glow.addColorStop(0.7, "rgba(56, 189, 248, 0.35)");
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    } else {
      glow.addColorStop(0, "rgba(186, 230, 253, 0.85)");
      glow.addColorStop(0.5, `rgba(56, 189, 248, ${0.25 + this.coreCharge * 0.4})`);
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.restored ? "#e0f2fe" : "#7dd3fc";
    ctx.strokeStyle = this.restored ? "#86efac" : "#e0f2fe";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(224, 242, 254, 0.92)";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CRYO CORE", cx, cy + r * 0.9 + 14);
    ctx.restore();
  }

  render(ctx) {
    if (this.empFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${this.empFlash * 0.3})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    this.renderCore(ctx);

    for (const n of this.nodes) {
      n.rotor.render(ctx);
      n.valve.render(ctx);
      n.tower.render(ctx);
    }

    if (this.restored) {
      ctx.save();
      ctx.fillStyle = "rgba(4, 16, 28, 0.55)";
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.fillStyle = "#86efac";
      ctx.shadowColor = "rgba(34, 197, 94, 0.7)";
      ctx.shadowBlur = 24;
      ctx.font = "800 44px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CRYO FACILITY RESTORED", this.w / 2, this.h / 2);
      ctx.restore();
      return;
    }

    const balancedCount = this.nodes.filter((n) => n.tower.telemetry.status.key === "balanced").length;
    ctx.fillStyle = "rgba(6, 18, 32, 0.88)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(this.w / 2 - 310, 16, 620, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = balancedCount === 6 ? "#86efac" : "#e0f2fe";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      balancedCount === 6
        ? `ACTIVATING CRYO CORE — HOLD ${this.holdTime.toFixed(1)} / ${this.holdGoal.toFixed(1)}s`
        : `Level 5: The Ultimate Cryo Core · Balanced: ${balancedCount} / 6  |  Rapid EMP: ${this.empCountdown.toFixed(1)}s`,
      this.w / 2,
      36
    );
  }
}
