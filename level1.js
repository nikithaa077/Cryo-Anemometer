import { CupRotor, FrostValve } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";

export class Level1 {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720, { onComplete } = {}) {
    this.canvas = canvas;
    this.w = logicalWidth;
    this.h = logicalHeight;
    this.onComplete = onComplete;

    // Left pair (System A)
    this.rotorA = new CupRotor(200, 360, 72);
    this.valveA = new FrostValve(365, 455, 58);
    this.towerA = new AnemometerTower(445, 290);

    // Right pair (System B)
    this.towerB = new AnemometerTower(835, 290);
    this.valveB = new FrostValve(915, 455, 58);
    this.rotorB = new CupRotor(1080, 360, 72);

    // Initial slightly off-target settings so the player gets to balance both
    this.rotorA.targetRpm = 35;
    this.valveA.targetOpenness = 0.35;
    this.rotorB.targetRpm = 145;
    this.valveB.targetOpenness = 0.85;

    this.targetA = 50;
    this.targetB = 60;

    // Central updraft zone
    this.updraft = { x: 565, y: 120, w: 150, h: 480 };

    this.holdTime = 0;
    this.holdGoal = 3.0;
    this.completed = false;
    this.time = 0;
    this.keys = new Set();
    this.activeDrag = null;

    this.onKeyDown = (e) => this.keys.add(e.key.toLowerCase());
    this.onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onWheel = this.handleWheel.bind(this);
  }

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }

  reset() {
    this.rotorA.targetRpm = 35;
    this.valveA.targetOpenness = 0.35;
    this.rotorB.targetRpm = 145;
    this.valveB.targetOpenness = 0.85;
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
    const { x, y } = this.toLogicalCoords(e);
    const items = [this.rotorA, this.valveA, this.rotorB, this.valveB];
    for (const item of items) {
      if (item.onPointerDown(x, y)) {
        this.activeDrag = item;
        break;
      }
    }
  }

  handlePointerMove(e) {
    const { x, y } = this.toLogicalCoords(e);
    this.rotorA.onPointerMove(x, y);
    this.valveA.onPointerMove(x, y);
    this.rotorB.onPointerMove(x, y);
    this.valveB.onPointerMove(x, y);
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
    if (this.valveA.hitTest(x, y)) this.valveA.adjust(dir * 0.08);
    else if (this.valveB.hitTest(x, y)) this.valveB.adjust(dir * 0.08);
    else if (this.rotorB.hitTest(x, y)) this.rotorB.adjustRpm(dir * 12);
    else this.rotorA.adjustRpm(dir * 12);
  }

  update(dt) {
    this.time += dt;

    // Keyboard controls: System A (A/D, W/S) & System B (J/L, I/K)
    if (this.keys.has("a")) this.rotorA.adjustRpm(-105 * dt);
    if (this.keys.has("d")) this.rotorA.adjustRpm(105 * dt);
    if (this.keys.has("w")) this.valveA.adjust(0.7 * dt);
    if (this.keys.has("s")) this.valveA.adjust(-0.7 * dt);

    if (this.keys.has("j")) this.rotorB.adjustRpm(-105 * dt);
    if (this.keys.has("l")) this.rotorB.adjustRpm(105 * dt);
    if (this.keys.has("i")) this.valveB.adjust(0.7 * dt);
    if (this.keys.has("k")) this.valveB.adjust(-0.7 * dt);

    this.rotorA.update(dt, 0.35 + this.valveA.openness * 0.95);
    this.valveA.update(dt);
    this.rotorB.update(dt, 0.35 + this.valveB.openness * 0.95);
    this.valveB.update(dt);

    this.towerA.update(dt, {
      rotorRpm: this.rotorA.currentRpm,
      valveOpenness: this.valveA.openness,
      targetPressure: this.targetA,
      level: 1,
    });
    this.towerB.update(dt, {
      rotorRpm: this.rotorB.currentRpm,
      valveOpenness: this.valveB.openness,
      targetPressure: this.targetB,
      level: 1,
    });

    const aBalanced = this.towerA.telemetry.status.key === "balanced";
    const bBalanced = this.towerB.telemetry.status.key === "balanced";

    if (aBalanced && bBalanced && !this.completed) {
      this.holdTime += dt;
      if (this.holdTime >= this.holdGoal) {
        this.completed = true;
        this.onComplete?.();
      }
    } else if (!this.completed) {
      this.holdTime = Math.max(0, this.holdTime - dt * 1.4);
    }
  }

  getGuidanceText() {
    const aOk = this.towerA.telemetry.status.key === "balanced";
    const bOk = this.towerB.telemetry.status.key === "balanced";
    if (!aOk && !bOk) return "Step 1: Balance LEFT Tower A using A/D & W/S (or drag/scroll).";
    if (aOk && !bOk) return "Step 2: Great! Now balance RIGHT Tower B using J/L & I/K (or drag/scroll).";
    if (!aOk && bOk) return "Step 2: Right side balanced! Now balance LEFT Tower A.";
    return `Step 3: HOLD BOTH BALANCED — ${this.holdTime.toFixed(1)} / ${this.holdGoal.toFixed(1)}s`;
  }

  render(ctx) {
    // Central Updraft column
    const u = this.updraft;
    const grad = ctx.createLinearGradient(0, u.y + u.h, 0, u.y);
    grad.addColorStop(0, "rgba(56, 189, 248, 0.24)");
    grad.addColorStop(0.5, "rgba(125, 211, 252, 0.12)");
    grad.addColorStop(1, "rgba(56, 189, 248, 0.02)");
    ctx.fillStyle = grad;
    ctx.fillRect(u.x, u.y, u.w, u.h);

    ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(u.x, u.y, u.w, u.h);
    ctx.setLineDash([]);

    // Rising updraft chevrons
    ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = u.y + u.h - (((this.time * 95 + i * 80) % u.h));
      const cx = u.x + u.w / 2;
      ctx.beginPath();
      ctx.moveTo(cx - 26, y + 10);
      ctx.lineTo(cx, y - 6);
      ctx.lineTo(cx + 26, y + 10);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(186, 230, 253, 0.78)";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CENTRAL UPDRAFT", u.x + u.w / 2, u.y - 12);

    // Draw both systems
    this.rotorA.render(ctx);
    this.valveA.render(ctx);
    this.towerA.render(ctx);

    this.towerB.render(ctx);
    this.valveB.render(ctx);
    this.rotorB.render(ctx);

    // Step-by-step guidance banner
    ctx.fillStyle = "rgba(6, 18, 32, 0.85)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(this.w / 2 - 280, 16, 560, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.holdTime > 0 ? "#86efac" : "#e0f2fe";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.getGuidanceText(), this.w / 2, 36);

    // 3-second hold progress bar
    const ratio = Math.min(1, this.holdTime / this.holdGoal);
    const barW = 240;
    const barX = this.w / 2 - barW / 2;
    const barY = 66;
    ctx.fillStyle = "rgba(15, 35, 56, 0.8)";
    ctx.fillRect(barX, barY, barW, 8);
    ctx.fillStyle = ratio > 0 ? "#22c55e" : "rgba(125, 211, 252, 0.25)";
    ctx.fillRect(barX, barY, barW * ratio, 8);
  }
}
