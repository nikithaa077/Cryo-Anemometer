export const WIND_STATUS = Object.freeze({
  LOW: { key: "low", label: "LOW", color: "#38bdf8", glow: "rgba(56, 189, 248, 0.45)" },
  NEAR: { key: "near", label: "NEAR TARGET", color: "#facc15", glow: "rgba(250, 204, 21, 0.45)" },
  BALANCED: { key: "balanced", label: "BALANCED", color: "#22c55e", glow: "rgba(34, 197, 94, 0.5)" },
  OVERLOAD: { key: "overload", label: "OVERLOADING", color: "#ef4444", glow: "rgba(239, 68, 68, 0.55)" },
});

/**
 * Calculates live wind system telemetry from CupRotor RPM and FrostValve openness.
 */
export function calculateWindSystem({
  rotorRpm = 0,
  valveOpenness = 0.5,
  targetPressure = 55,
  level = 1,
} = {}) {
  const effectiveTarget = targetPressure + (level - 1) * 5;
  const speedContribution = Math.abs(rotorRpm) * 0.55;
  const flowMultiplier = 0.35 + valveOpenness * 1.15;
  const pressure = Math.min(120, Math.max(0, speedContribution * flowMultiplier));
  const normalized = Math.min(1, pressure / 100);
  const delta = pressure - effectiveTarget;

  let status = WIND_STATUS.LOW;
  if (delta > 20 || pressure >= 92) {
    status = WIND_STATUS.OVERLOAD;
  } else if (Math.abs(delta) <= 7) {
    status = WIND_STATUS.BALANCED;
  } else if (Math.abs(delta) <= 18) {
    status = WIND_STATUS.NEAR;
  }

  return {
    pressure,
    target: effectiveTarget,
    normalized,
    delta,
    status,
  };
}

export class AnemometerTower {
  constructor(x = 640, y = 345) {
    this.x = x;
    this.y = y;
    this.width = 58;
    this.height = 190;
    this.displayNormalized = 0;
    this.telemetry = calculateWindSystem();
  }

  update(dt, windInput) {
    this.telemetry = calculateWindSystem(windInput);
    const blend = 1 - Math.exp(-8 * dt);
    this.displayNormalized += (this.telemetry.normalized - this.displayNormalized) * blend;
  }

  render(ctx) {
    const { x, y, width, height } = this;
    const { pressure, target, status } = this.telemetry;
    const left = x - width / 2;
    const top = y - height / 2;

    ctx.save();

    // Tower outer frame
    ctx.fillStyle = "rgba(7, 20, 34, 0.88)";
    ctx.strokeStyle = status.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, 10);
    ctx.fill();
    ctx.stroke();

    // Inner gauge track
    const pad = 10;
    const trackX = left + pad;
    const trackY = top + pad;
    const trackW = width - pad * 2;
    const trackH = height - pad * 2;

    ctx.fillStyle = "rgba(15, 35, 56, 0.9)";
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, 6);
    ctx.fill();

    // Filled pressure bar
    const fillH = Math.max(4, trackH * this.displayNormalized);
    const fillY = trackY + trackH - fillH;
    ctx.fillStyle = status.color;
    ctx.shadowColor = status.glow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(trackX, fillY, trackW, fillH, 6);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Target marker line
    const targetRatio = Math.min(1, Math.max(0, target / 100));
    const targetY = trackY + trackH - trackH * targetRatio;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(left - 6, targetY);
    ctx.lineTo(left + width + 6, targetY);
    ctx.stroke();

    // Top mast icon
    ctx.strokeStyle = "rgba(186, 230, 253, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top - 22);
    ctx.stroke();
    ctx.fillStyle = status.color;
    ctx.beginPath();
    ctx.arc(x, top - 24, 5, 0, Math.PI * 2);
    ctx.fill();

    // Label & status readout
    ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TOWER GAUGE", x, top + height + 22);

    ctx.fillStyle = status.color;
    ctx.font = "700 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(`${Math.round(pressure)} kPa · ${status.label}`, x, top + height + 42);

    ctx.fillStyle = "rgba(148, 179, 200, 0.85)";
    ctx.font = "500 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Target: ${Math.round(target)} kPa`, x, top + height + 58);

    ctx.restore();
  }
}
