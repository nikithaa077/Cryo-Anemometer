export class EnergySystem {
  constructor(maxEnergy = 100) {
    this.maxEnergy = maxEnergy;
    this.energy = maxEnergy;
    this.displayEnergy = maxEnergy;
    this.depleted = false;
    this.lastDelta = 0; // positive = recovering, negative = draining
  }

  reset() {
    this.energy = this.maxEnergy;
    this.displayEnergy = this.maxEnergy;
    this.depleted = false;
    this.lastDelta = 0;
  }

  drain(amount) {
    if (amount <= 0 || this.depleted) return;
    this.energy = Math.max(0, this.energy - amount);
    this.lastDelta = -amount;
    if (this.energy <= 0) {
      this.depleted = true;
    }
  }

  recover(amount) {
    if (amount <= 0 || this.depleted) return;
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
    this.lastDelta = amount;
  }

  onWrongAdjustment(penalty = 2.5) {
    this.drain(penalty);
  }

  onHazardHit(isEmp = false) {
    this.drain(isEmp ? 18 : 12);
  }

  /**
   * Fair continuous energy update from tower telemetry:
   * - Green (balanced): recovers energy
   * - Yellow (near): neutral / tiny recovery
   * - Blue (low): gentle drain (under-performing / wasted wind)
   * - Red (overload): stronger drain (wasted excess pressure)
   */
  updateFromWind(dt, telemetry) {
    if (!telemetry || this.depleted) return;

    const statusKey = telemetry.status?.key;
    if (statusKey === "balanced") {
      this.recover(7.5 * dt);
    } else if (statusKey === "near") {
      this.recover(1.0 * dt);
    } else if (statusKey === "low") {
      this.drain(2.2 * dt);
    } else if (statusKey === "overload") {
      this.drain(6.5 * dt);
    }

    const blend = 1 - Math.exp(-9 * dt);
    this.displayEnergy += (this.energy - this.displayEnergy) * blend;
  }

  getRatio() {
    return Math.max(0, Math.min(1, this.displayEnergy / this.maxEnergy));
  }

  renderHudBar(ctx, x = 24, y = 48, w = 220, h = 16) {
    const ratio = this.getRatio();
    const color =
      ratio > 0.55 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#ef4444";

    ctx.save();
    ctx.fillStyle = "rgba(6, 18, 32, 0.8)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.stroke();

    if (ratio > 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, Math.max(4, (w - 4) * ratio), h - 4, 4);
      ctx.fill();
    }

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`ENERGY ${Math.round(this.energy)}%`, x + 8, y + h / 2 + 0.5);
    ctx.restore();
  }
}

export class EnergyRechargePoint {
  constructor(x, y, { radius = 26, chargeAmount = 35, cooldown = 6 } = {}) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.chargeAmount = chargeAmount;
    this.cooldown = cooldown;
    this.cooldownTimer = 0;
  }

  get ready() {
    return this.cooldownTimer <= 0;
  }

  update(dt, player, energySystem) {
    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      return false;
    }

    if (player && energySystem) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      if (Math.hypot(px - this.x, py - this.y) <= this.radius + 20) {
        energySystem.recover(this.chargeAmount);
        this.cooldownTimer = this.cooldown;
        return true;
      }
    }
    return false;
  }

  render(ctx, camera = { x: 0, y: 0 }, time = 0) {
    const cx = this.x - camera.x;
    const cy = this.y - camera.y;
    const pulse = this.ready ? 1 + Math.sin(time * 4) * 0.08 : 1;

    ctx.save();
    ctx.strokeStyle = this.ready ? "#22c55e" : "rgba(125, 211, 252, 0.25)";
    ctx.fillStyle = this.ready ? "rgba(34, 197, 94, 0.2)" : "rgba(15, 35, 56, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, this.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (this.ready) {
      ctx.fillStyle = "#86efac";
      ctx.font = "700 14px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+", cx, cy + 1);
    }
    ctx.restore();
  }
}
