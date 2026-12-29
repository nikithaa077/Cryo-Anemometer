export function aabbOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export class PhysicalEngine {
  constructor({
    gravity = 1400,
    maxFallSpeed = 980,
    airDrag = 0.04,
    groundFriction = 0.18,
    cameraWidth = 1280,
    cameraHeight = 720,
    cameraSmoothing = 8,
  } = {}) {
    this.gravity = gravity;
    this.maxFallSpeed = maxFallSpeed;
    this.airDrag = airDrag;
    this.groundFriction = groundFriction;

    this.camera = {
      x: 0,
      y: 0,
      w: cameraWidth,
      h: cameraHeight,
      smoothing: cameraSmoothing,
    };
  }

  /**
   * Samples the combined wind force vector at world point (x, y).
   * Each zone supports: { x, y, w, h, fx, fy, gustAmplitude?, gustFrequency?, phase? }
   */
  sampleWindForce(x, y, time = 0, windZones = []) {
    let totalFx = 0;
    let totalFy = 0;

    for (const zone of windZones) {
      if (
        x >= zone.x &&
        x <= zone.x + zone.w &&
        y >= zone.y &&
        y <= zone.y + zone.h
      ) {
        const gustAmp = zone.gustAmplitude ?? 0;
        const gustFreq = zone.gustFrequency ?? 2.2;
        const phase = zone.phase ?? 0;
        const gust = 1 + gustAmp * Math.sin(time * gustFreq + phase);

        totalFx += (zone.fx ?? 0) * gust;
        totalFy += (zone.fy ?? 0) * gust;
      }
    }

    return { fx: totalFx, fy: totalFy };
  }

  /**
   * Applies gravity, wind-zone force sampling, damping, and axis-separated AABB resolution.
   * Mutates `body` ({ x, y, w, h, vx, vy, mass?, windScale?, grounded? }).
   */
  stepBody(body, platforms = [], windZones = [], dt = 0, time = 0) {
    const mass = body.mass ?? 1;
    const windScale = body.windScale ?? 1;

    // Sample wind at body center
    const cx = body.x + body.w * 0.5;
    const cy = body.y + body.h * 0.5;
    const wind = this.sampleWindForce(cx, cy, time, windZones);

    // Forces -> Acceleration
    const ax = (wind.fx * windScale) / mass;
    const ay = this.gravity + (wind.fy * windScale) / mass;

    body.vx += ax * dt;
    body.vy += ay * dt;

    // Simple drag / friction
    const damping = body.grounded ? this.groundFriction : this.airDrag;
    const dragFactor = Math.max(0, 1 - damping * Math.min(1, dt * 60));
    if (body.applyDrag !== false) {
      body.vx *= dragFactor;
    }

    // Clamp fall speed
    if (body.vy > this.maxFallSpeed) {
      body.vy = this.maxFallSpeed;
    }

    // Axis-separated AABB platform resolution
    this.resolvePlatforms(body, platforms, dt);

    return wind;
  }

  /**
   * Resolves horizontal (X) movement first, then vertical (Y) movement
   * to prevent corner snagging and tunneling.
   */
  resolvePlatforms(body, platforms, dt) {
    body.grounded = false;
    body.hitCeiling = false;
    body.wallLeft = false;
    body.wallRight = false;

    // 1. Horizontal axis
    body.x += body.vx * dt;
    for (const p of platforms) {
      if (!aabbOverlap(body, p)) continue;

      if (body.vx > 0) {
        body.x = p.x - body.w;
        body.wallRight = true;
      } else if (body.vx < 0) {
        body.x = p.x + p.w;
        body.wallLeft = true;
      }
      body.vx = 0;
    }

    // 2. Vertical axis
    body.y += body.vy * dt;
    for (const p of platforms) {
      if (!aabbOverlap(body, p)) continue;

      if (body.vy > 0) {
        body.y = p.y - body.h;
        body.grounded = true;
      } else if (body.vy < 0) {
        body.y = p.y + p.h;
        body.hitCeiling = true;
      }
      body.vy = 0;
    }
  }

  /**
   * Smoothly tracks a target rect ({ x, y, w, h }) with frame-rate-independent
   * exponential damping, clamped inside optional worldBounds ({ x, y, w, h }).
   */
  updateCamera(target, dt, worldBounds = null, lookAhead = { x: 0, y: 0 }) {
    if (!target) return this.camera;

    const targetCenterX = target.x + target.w * 0.5 + (lookAhead.x ?? 0);
    const targetCenterY = target.y + target.h * 0.5 + (lookAhead.y ?? 0);

    let desiredX = targetCenterX - this.camera.w * 0.5;
    let desiredY = targetCenterY - this.camera.h * 0.5;

    if (worldBounds) {
      const maxX = Math.max(worldBounds.x, worldBounds.x + worldBounds.w - this.camera.w);
      const maxY = Math.max(worldBounds.y, worldBounds.y + worldBounds.h - this.camera.h);
      desiredX = Math.min(Math.max(desiredX, worldBounds.x), maxX);
      desiredY = Math.min(Math.max(desiredY, worldBounds.y), maxY);
    }

    const t = 1 - Math.exp(-this.camera.smoothing * Math.max(0, dt));
    this.camera.x += (desiredX - this.camera.x) * t;
    this.camera.y += (desiredY - this.camera.y) * t;

    return this.camera;
  }

  /**
   * Instantly snaps the camera to the target without smoothing.
   */
  snapCamera(target, worldBounds = null) {
    if (!target) return this.camera;

    let desiredX = target.x + target.w * 0.5 - this.camera.w * 0.5;
    let desiredY = target.y + target.h * 0.5 - this.camera.h * 0.5;

    if (worldBounds) {
      const maxX = Math.max(worldBounds.x, worldBounds.x + worldBounds.w - this.camera.w);
      const maxY = Math.max(worldBounds.y, worldBounds.y + worldBounds.h - this.camera.h);
      desiredX = Math.min(Math.max(desiredX, worldBounds.x), maxX);
      desiredY = Math.min(Math.max(desiredY, worldBounds.y), maxY);
    }

    this.camera.x = desiredX;
    this.camera.y = desiredY;
    return this.camera;
  }
}
