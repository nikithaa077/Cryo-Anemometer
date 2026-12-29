const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

export class CupRotor {
  constructor(x = 430, y = 360, radius = 92) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.angle = 0;
    this.targetRpm = 60; // -180 to 180
    this.currentRpm = 60;
    this.minRpm = -180;
    this.maxRpm = 180;
    this.hovered = false;
    this.dragging = false;
    this.lastDragAngle = 0;
  }

  adjustRpm(delta) {
    this.targetRpm = clamp(this.targetRpm + delta, this.minRpm, this.maxRpm);
  }

  reset() {
    this.targetRpm = 60;
  }

  hitTest(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= (this.radius + 18) * (this.radius + 18);
  }

  onPointerDown(px, py) {
    if (!this.hitTest(px, py)) return false;
    this.dragging = true;
    this.lastDragAngle = Math.atan2(py - this.y, px - this.x);
    return true;
  }

  onPointerMove(px, py) {
    this.hovered = this.hitTest(px, py);
    if (!this.dragging) return;

    const nextAngle = Math.atan2(py - this.y, px - this.x);
    let delta = nextAngle - this.lastDragAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;

    this.angle += delta;
    this.targetRpm = clamp(this.targetRpm + delta * 120, this.minRpm, this.maxRpm);
    this.lastDragAngle = nextAngle;
  }

  onPointerUp() {
    this.dragging = false;
  }

  update(dt, windFactor = 1) {
    // Smoothly approach target RPM influenced by frost valve flow
    const effectiveTarget = this.targetRpm * windFactor;
    const blend = 1 - Math.exp(-6 * dt);
    this.currentRpm += (effectiveTarget - this.currentRpm) * blend;

    if (!this.dragging) {
      const radPerSec = (this.currentRpm * Math.PI * 2) / 60;
      this.angle += radPerSec * dt;
    }
  }

  render(ctx) {
    const { x, y, radius, angle, hovered, dragging } = this;

    ctx.save();
    ctx.translate(x, y);

    // Outer telemetry ring
    ctx.strokeStyle = dragging || hovered ? "rgba(125, 211, 252, 0.85)" : "rgba(125, 211, 252, 0.32)";
    ctx.lineWidth = dragging ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 16, 0, Math.PI * 2);
    ctx.stroke();

    // 3 anemometer cup arms
    for (let i = 0; i < 3; i++) {
      const a = angle + (i * Math.PI * 2) / 3;
      const cx = Math.cos(a) * radius;
      const cy = Math.sin(a) * radius;

      ctx.strokeStyle = "rgba(186, 230, 253, 0.8)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Cup scoop
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = "#0ea5e9";
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Center hub
    ctx.fillStyle = "#0c243c";
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#bae6fd";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Readout label
    ctx.fillStyle = "rgba(224, 242, 254, 0.92)";
    ctx.font = "700 15px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CUP ROTOR", x, y + radius + 42);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${Math.round(this.currentRpm)} RPM`, x, y + radius + 62);
  }
}

export class FrostValve {
  constructor(x = 850, y = 360, radius = 84) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.openness = 0.55; // 0.0 (closed) to 1.0 (fully open)
    this.targetOpenness = 0.55;
    this.pulseTimer = 0;
    this.hovered = false;
    this.dragging = false;
    this.lastDragY = 0;
  }

  adjust(delta) {
    this.targetOpenness = clamp(this.targetOpenness + delta, 0, 1);
  }

  pulse() {
    this.pulseTimer = 0.45;
    this.targetOpenness = this.targetOpenness > 0.5 ? 0.15 : 0.95;
  }

  hitTest(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= (this.radius + 18) * (this.radius + 18);
  }

  onPointerDown(px, py) {
    if (!this.hitTest(px, py)) return false;
    this.dragging = true;
    this.lastDragY = py;
    return true;
  }

  onPointerMove(px, py) {
    this.hovered = this.hitTest(px, py);
    if (!this.dragging) return;

    const dy = this.lastDragY - py;
    this.adjust(dy * 0.008);
    this.lastDragY = py;
  }

  onPointerUp() {
    this.dragging = false;
  }

  update(dt) {
    if (this.pulseTimer > 0) this.pulseTimer = Math.max(0, this.pulseTimer - dt);
    const blend = 1 - Math.exp(-9 * dt);
    this.openness += (this.targetOpenness - this.openness) * blend;
  }

  render(ctx) {
    const { x, y, radius, openness, hovered, dragging, pulseTimer } = this;
    const valveAngle = openness * Math.PI * 1.5;

    ctx.save();
    ctx.translate(x, y);

    // Outer housing
    ctx.fillStyle = "rgba(8, 25, 44, 0.85)";
    ctx.strokeStyle =
      pulseTimer > 0
        ? "#e0f2fe"
        : dragging || hovered
          ? "rgba(125, 211, 252, 0.9)"
          : "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = pulseTimer > 0 || dragging ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Openness arc gauge
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4, -Math.PI * 0.5, -Math.PI * 0.5 + openness * Math.PI * 2);
    ctx.stroke();

    // Rotating frost valve wheel
    ctx.rotate(valveAngle);
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (radius - 20), Math.sin(a) * (radius - 20));
      ctx.stroke();
    }

    ctx.fillStyle = "#0ea5e9";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Readout label
    ctx.fillStyle = "rgba(224, 242, 254, 0.92)";
    ctx.font = "700 15px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FROST VALVE", x, y + radius + 42);

    ctx.fillStyle = "#7dd3fc";
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${Math.round(openness * 100)}% OPEN`, x, y + radius + 62);
  }
}

export class MachineryController {
  constructor(canvas, logicalWidth = 1280, logicalHeight = 720) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;

    this.rotor = new CupRotor(430, 345, 90);
    this.valve = new FrostValve(850, 345, 82);
    this.keys = new Set();

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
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

  toLogicalCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.logicalWidth,
      y: ((e.clientY - rect.top) / rect.height) * this.logicalHeight,
    };
  }

  handleKeyDown(e) {
    const key = e.key.toLowerCase();
    this.keys.add(key);
    if (e.code === "Space") {
      e.preventDefault();
      this.valve.pulse();
    }
  }

  handleKeyUp(e) {
    this.keys.delete(e.key.toLowerCase());
  }

  handlePointerDown(e) {
    const { x, y } = this.toLogicalCoords(e);
    if (!this.rotor.onPointerDown(x, y)) {
      this.valve.onPointerDown(x, y);
    }
  }

  handlePointerMove(e) {
    const { x, y } = this.toLogicalCoords(e);
    this.rotor.onPointerMove(x, y);
    this.valve.onPointerMove(x, y);
  }

  handlePointerUp() {
    this.rotor.onPointerUp();
    this.valve.onPointerUp();
  }

  handleWheel(e) {
    e.preventDefault();
    const { x, y } = this.toLogicalCoords(e);
    const dir = e.deltaY < 0 ? 1 : -1;

    if (this.valve.hitTest(x, y)) {
      this.valve.adjust(dir * 0.08);
    } else {
      this.rotor.adjustRpm(dir * 12);
    }
  }

  applyDockAction(action) {
    switch (action) {
      case "rotor-dec":
        this.rotor.adjustRpm(-20);
        break;
      case "rotor-inc":
        this.rotor.adjustRpm(20);
        break;
      case "rotor-reset":
        this.rotor.reset();
        break;
      case "valve-dec":
        this.valve.adjust(-0.12);
        break;
      case "valve-inc":
        this.valve.adjust(0.12);
        break;
      case "valve-pulse":
        this.valve.pulse();
        break;
      default:
        break;
    }
  }

  update(dt) {
    if (this.keys.has("a")) this.rotor.adjustRpm(-110 * dt);
    if (this.keys.has("d")) this.rotor.adjustRpm(110 * dt);
    if (this.keys.has("w")) this.valve.adjust(0.75 * dt);
    if (this.keys.has("s")) this.valve.adjust(-0.75 * dt);

    const windFactor = 0.35 + this.valve.openness * 0.95;
    this.rotor.update(dt, windFactor);
    this.valve.update(dt);
  }

  render(ctx) {
    // Connecting cryo conduit pipe between CupRotor and FrostValve
    const flowAlpha = 0.16 + this.valve.openness * 0.52;
    ctx.strokeStyle = `rgba(56, 189, 248, ${flowAlpha})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(this.rotor.x + this.rotor.radius + 14, this.rotor.y);
    ctx.lineTo(this.valve.x - this.valve.radius - 10, this.valve.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(224, 242, 254, ${flowAlpha * 0.8})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(this.rotor.x + this.rotor.radius + 14, this.rotor.y);
    ctx.lineTo(this.valve.x - this.valve.radius - 10, this.valve.y);
    ctx.stroke();
    ctx.setLineDash([]);

    this.rotor.render(ctx);
    this.valve.render(ctx);
  }
}
