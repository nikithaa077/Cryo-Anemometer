import { CupRotor, FrostValve } from "./machinery.js";
import { AnemometerTower } from "./wind-system.js";
import {
  BrittleFrostFracture,
  MovingIceBarrier,
  RotatingWindBlocks,
  EMPZone,
} from "./obstacles.js";

export class Level2 {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720, { onComplete } = {}) {
    this.canvas = canvas;
    this.w = logicalWidth;
    this.h = logicalHeight;
    this.onComplete = onComplete;

    // 3 Towers + coupled rotors/valves
    this.towers = [
      {
        rotor: new CupRotor(180, 390, 62),
        valve: new FrostValve(180, 540, 44),
        tower: new AnemometerTower(315, 320),
        target: 48,
      },
      {
        rotor: new CupRotor(640, 515, 62),
        valve: new FrostValve(785, 515, 44),
        tower: new AnemometerTower(640, 290),
        target: 62,
      },
      {
        rotor: new CupRotor(1100, 390, 62),
        valve: new FrostValve(1100, 540, 44),
        tower: new AnemometerTower(965, 320),
        target: 55,
      },
    ];

    // Starting offsets
    this.towers[0].rotor.targetRpm = 32;
    this.towers[0].valve.targetOpenness = 0.35;
    this.towers[1].rotor.targetRpm = 148;
    this.towers[1].valve.targetOpenness = 0.8;
    this.towers[2].rotor.targetRpm = 45;
    this.towers[2].valve.targetOpenness = 0.5;

    // Moving brittle frost fractures & moving ice barrier
    this.fractures = [
      new BrittleFrostFracture(420, 440, 96, 22),
      new BrittleFrostFracture(760, 440, 96, 22),
    ];
    this.barrier = new MovingIceBarrier(470, 180, 92, 22, { endX: 720, endY: 180, speed: 1.4 });

    // Spinning wind blades
    this.blades = [
      new RotatingWindBlocks(480, 320, { radius: 52, blockSize: 20, count: 3, angularSpeed: 2.1 }),
      new RotatingWindBlocks(800, 320, { radius: 52, blockSize: 20, count: 3, angularSpeed: -2.1 }),
    ];

    // Shield-switched EMPs
    this.emps = [
      new EMPZone(480, 320, 88, { chargeDuration: 1.3, activeDuration: 0.45, cooldown: 2.0 }),
      new EMPZone(800, 320, 88, { chargeDuration: 1.3, activeDuration: 0.45, cooldown: 2.0 }),
    ];
    this.shieldActive = false;
    this.shieldSwitch = { x: 640, y: 120, w: 170, h: 36 };

    this.holdTime = 0;
    this.holdGoal = 3.0;
    this.completed = false;
    this.time = 0;
    this.activeDrag = null;

    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onWheel = this.handleWheel.bind(this);
    this.onKeyDown = (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        this.shieldActive = !this.shieldActive;
      }
    };
  }

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }

  reset() {
    this.holdTime = 0;
    this.completed = false;
    this.shieldActive = false;
    this.time = 0;
    this.towers[0].rotor.targetRpm = 32;
    this.towers[0].valve.targetOpenness = 0.35;
    this.towers[1].rotor.targetRpm = 148;
    this.towers[1].valve.targetOpenness = 0.8;
    this.towers[2].rotor.targetRpm = 45;
    this.towers[2].valve.targetOpenness = 0.5;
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
    const s = this.shieldSwitch;
    if (x >= s.x - s.w / 2 && x <= s.x + s.w / 2 && y >= s.y - s.h / 2 && y <= s.y + s.h / 2) {
      this.shieldActive = !this.shieldActive;
      return;
    }

    for (const f of this.fractures) {
      if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) {
        f.triggerCrack();
        return;
      }
    }

    for (const group of this.towers) {
      if (group.rotor.onPointerDown(x, y)) {
        this.activeDrag = group.rotor;
        return;
      }
      if (group.valve.onPointerDown(x, y)) {
        this.activeDrag = group.valve;
        return;
      }
    }
  }

  handlePointerMove(e) {
    const { x, y } = this.toLogicalCoords(e);
    for (const group of this.towers) {
      group.rotor.onPointerMove(x, y);
      group.valve.onPointerMove(x, y);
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
    for (const group of this.towers) {
      if (group.valve.hitTest(x, y)) {
        group.valve.adjust(dir * 0.08);
        return;
      }
      if (group.rotor.hitTest(x, y)) {
        group.rotor.adjustRpm(dir * 12);
        return;
      }
    }
  }

  update(dt) {
    this.time += dt;
    this.barrier.update(dt, this.time);
    for (const f of this.fractures) f.update(dt, this.time, null);
    for (const b of this.blades) b.update(dt, this.time);
    if (!this.shieldActive) {
      for (const emp of this.emps) emp.update(dt, this.time);
    }

    let balancedCount = 0;
    for (const group of this.towers) {
      group.rotor.update(dt, 0.35 + group.valve.openness * 0.95);
      group.valve.update(dt);
      group.tower.update(dt, {
        rotorRpm: group.rotor.currentRpm,
        valveOpenness: group.valve.openness,
        targetPressure: group.target,
        level: 2,
      });
      if (group.tower.telemetry.status.key === "balanced") balancedCount += 1;
    }

    if (balancedCount === 3 && !this.completed) {
      this.holdTime += dt;
      if (this.holdTime >= this.holdGoal) {
        this.completed = true;
        this.onComplete?.();
      }
    } else if (!this.completed) {
      this.holdTime = Math.max(0, this.holdTime - dt * 1.4);
    }
  }

  render(ctx) {
    // Icy surface floor band
    const iceGrad = ctx.createLinearGradient(0, 560, 0, this.h);
    iceGrad.addColorStop(0, "rgba(125, 211, 252, 0.22)");
    iceGrad.addColorStop(1, "rgba(14, 165, 233, 0.08)");
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 580, this.w, this.h - 580);
    ctx.strokeStyle = "rgba(186, 230, 253, 0.4)";
    ctx.beginPath();
    ctx.moveTo(0, 580);
    ctx.lineTo(this.w, 580);
    ctx.stroke();

    // Obstacles
    this.barrier.render(ctx);
    for (const f of this.fractures) f.render(ctx);
    for (const emp of this.emps) emp.render(ctx);
    for (const b of this.blades) b.render(ctx);

    // Shield Switch button
    const s = this.shieldSwitch;
    ctx.save();
    ctx.fillStyle = this.shieldActive ? "rgba(34, 197, 94, 0.28)" : "rgba(15, 35, 56, 0.85)";
    ctx.strokeStyle = this.shieldActive ? "#22c55e" : "#facc15";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = this.shieldActive ? "#86efac" : "#fef08a";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.shieldActive ? "EMP SHIELD: ON (Space)" : "EMP SHIELD: OFF (Space)", s.x, s.y + 1);
    ctx.restore();

    // 3 Towers & machinery
    for (const group of this.towers) {
      group.rotor.render(ctx);
      group.valve.render(ctx);
      group.tower.render(ctx);
    }

    // Header banner
    const balancedCount = this.towers.filter((g) => g.tower.telemetry.status.key === "balanced").length;
    ctx.fillStyle = "rgba(6, 18, 32, 0.85)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.4)";
    ctx.beginPath();
    ctx.roundRect(this.w / 2 - 270, 16, 540, 38, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = balancedCount === 3 ? "#86efac" : "#e0f2fe";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      balancedCount === 3
        ? `ALL 3 TOWERS BALANCED — HOLD ${this.holdTime.toFixed(1)} / ${this.holdGoal.toFixed(1)}s`
        : `Level 2: Frost Fracture Challenge · Balanced: ${balancedCount} / 3`,
      this.w / 2,
      35
    );
  }
}
