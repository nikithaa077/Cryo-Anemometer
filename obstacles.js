import { aabbOverlap } from "./physics.js";

export class Obstacle {
  constructor(x = 0, y = 0, w = 40, h = 40) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.active = true;
    this.isHazard = false;
    this.isSolid = false;
  }

  getBounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  update(_dt, _time, _player) {}

  render(_ctx, _camera) {}

  onPlayerCollision(_player) {}
}

/**
 * Ice platform that warns with growing fractures when stepped on,
 * shatters after `breakDelay`, and optionally respawns after `respawnDelay`.
 */
export class BrittleFrostFracture extends Obstacle {
  constructor(x, y, w = 96, h = 24, { breakDelay = 0.85, respawnDelay = 4.0 } = {}) {
    super(x, y, w, h);
    this.isSolid = true;
    this.surface = "ice";
    this.breakDelay = breakDelay;
    this.respawnDelay = respawnDelay;
    this.state = "intact"; // "intact" | "cracking" | "broken"
    this.timer = 0;
  }

  triggerCrack() {
    if (this.state === "intact") {
      this.state = "cracking";
      this.timer = 0;
    }
  }

  update(dt, _time, player) {
    if (this.state === "intact" && player) {
      const standingOnTop =
        player.x < this.x + this.w &&
        player.x + player.w > this.x &&
        Math.abs(player.y + player.h - this.y) <= 4;
      if (standingOnTop) this.triggerCrack();
    } else if (this.state === "cracking") {
      this.timer += dt;
      if (this.timer >= this.breakDelay) {
        this.state = "broken";
        this.isSolid = false;
        this.timer = 0;
      }
    } else if (this.state === "broken") {
      this.timer += dt;
      if (this.respawnDelay > 0 && this.timer >= this.respawnDelay) {
        this.state = "intact";
        this.isSolid = true;
        this.timer = 0;
      }
    }
  }

  render(ctx, camera = { x: 0, y: 0 }) {
    const px = this.x - camera.x;
    const py = this.y - camera.y;

    if (this.state === "broken") {
      ctx.save();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.25)";
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(px, py, this.w, this.h);
      ctx.restore();
      return;
    }

    const shake = this.state === "cracking" ? Math.sin(this.timer * 55) * 2.5 : 0;
    const progress = this.state === "cracking" ? this.timer / this.breakDelay : 0;

    ctx.save();
    ctx.translate(px + shake, py);
    ctx.fillStyle = this.state === "cracking" ? "rgba(56, 189, 248, 0.45)" : "rgba(125, 211, 252, 0.72)";
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.strokeStyle = this.state === "cracking" ? "#facc15" : "#e0f2fe";
    ctx.lineWidth = 1.8;
    ctx.strokeRect(0, 0, this.w, this.h);

    // Progressive fracture warning lines
    if (progress > 0) {
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.w * 0.2, 0);
      ctx.lineTo(this.w * 0.45, this.h * Math.min(1, progress * 1.2));
      ctx.lineTo(this.w * 0.78, this.h * progress);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Moving ice barrier oscillating smoothly between (x, y) and (endX, endY)
 * with a visible guide rail indicating its full travel path.
 */
export class MovingIceBarrier extends Obstacle {
  constructor(x, y, w = 80, h = 26, { endX = x + 180, endY = y, speed = 1.2, phase = 0 } = {}) {
    super(x, y, w, h);
    this.startX = x;
    this.startY = y;
    this.endX = endX;
    this.endY = endY;
    this.speed = speed;
    this.phase = phase;
    this.isSolid = true;
    this.surface = "ice";
  }

  update(_dt, time) {
    const t = (Math.sin(time * this.speed + this.phase) + 1) * 0.5;
    this.x = this.startX + (this.endX - this.startX) * t;
    this.y = this.startY + (this.endY - this.startY) * t;
  }

  render(ctx, camera = { x: 0, y: 0 }) {
    const ox = -camera.x;
    const oy = -camera.y;

    // Guide path warning
    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(this.startX + this.w / 2 + ox, this.startY + this.h / 2 + oy);
    ctx.lineTo(this.endX + this.w / 2 + ox, this.endY + this.h / 2 + oy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Barrier body
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.fillRect(this.x + ox, this.y + oy, this.w, this.h);
    ctx.strokeRect(this.x + ox, this.y + oy, this.w, this.h);
    ctx.restore();
  }
}

/**
 * Rotating wind blocks orbiting a central pivot with a dashed sweep-zone warning.
 */
export class RotatingWindBlocks extends Obstacle {
  constructor(cx, cy, { radius = 90, blockSize = 30, count = 3, angularSpeed = 1.6 } = {}) {
    super(cx - radius, cy - radius, radius * 2, radius * 2);
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;
    this.blockSize = blockSize;
    this.count = count;
    this.angularSpeed = angularSpeed;
    this.angle = 0;
    this.isHazard = true;
  }

  getBlockRects() {
    const rects = [];
    for (let i = 0; i < this.count; i++) {
      const a = this.angle + (i * Math.PI * 2) / this.count;
      const bx = this.cx + Math.cos(a) * this.radius - this.blockSize / 2;
      const by = this.cy + Math.sin(a) * this.radius - this.blockSize / 2;
      rects.push({ x: bx, y: by, w: this.blockSize, h: this.blockSize });
    }
    return rects;
  }

  update(dt) {
    this.angle += this.angularSpeed * dt;
  }

  onPlayerCollision(player) {
    for (const block of this.getBlockRects()) {
      if (aabbOverlap(player, block)) {
        const dir = player.x + player.w / 2 >= this.cx ? 1 : -1;
        player.takeDamage(1, dir);
        return true;
      }
    }
    return false;
  }

  render(ctx, camera = { x: 0, y: 0 }) {
    const ox = -camera.x;
    const oy = -camera.y;

    ctx.save();
    // Dashed sweep warning ring
    ctx.strokeStyle = "rgba(250, 204, 21, 0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(this.cx + ox, this.cy + oy, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pivot
    ctx.fillStyle = "#bae6fd";
    ctx.beginPath();
    ctx.arc(this.cx + ox, this.cy + oy, 8, 0, Math.PI * 2);
    ctx.fill();

    // Arms and blocks
    for (const block of this.getBlockRects()) {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.cx + ox, this.cy + oy);
      ctx.lineTo(block.x + block.w / 2 + ox, block.y + block.h / 2 + oy);
      ctx.stroke();

      ctx.fillStyle = "#0ea5e9";
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.fillRect(block.x + ox, block.y + oy, block.w, block.h);
      ctx.strokeRect(block.x + ox, block.y + oy, block.w, block.h);
    }
    ctx.restore();
  }
}

/**
 * EMP pulse zone with a clear telegraph charge ring before activating.
 */
export class EMPZone extends Obstacle {
  constructor(cx, cy, radius = 95, { chargeDuration = 1.2, activeDuration = 0.45, cooldown = 1.8 } = {}) {
    super(cx - radius, cy - radius, radius * 2, radius * 2);
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;
    this.chargeDuration = chargeDuration;
    this.activeDuration = activeDuration;
    this.cooldown = cooldown;
    this.phase = "cooldown"; // "cooldown" | "charging" | "active"
    this.timer = 0;
    this.isHazard = true;
  }

  update(dt) {
    this.timer += dt;
    if (this.phase === "cooldown" && this.timer >= this.cooldown) {
      this.phase = "charging";
      this.timer = 0;
    } else if (this.phase === "charging" && this.timer >= this.chargeDuration) {
      this.phase = "active";
      this.timer = 0;
    } else if (this.phase === "active" && this.timer >= this.activeDuration) {
      this.phase = "cooldown";
      this.timer = 0;
    }
  }

  onPlayerCollision(player) {
    if (this.phase !== "active") return false;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const dist = Math.hypot(px - this.cx, py - this.cy);
    if (dist <= this.radius) {
      player.takeDamage(1, px >= this.cx ? 1 : -1);
      return true;
    }
    return false;
  }

  render(ctx, camera = { x: 0, y: 0 }) {
    const cx = this.cx - camera.x;
    const cy = this.cy - camera.y;

    ctx.save();
    if (this.phase === "charging") {
      const p = this.timer / this.chargeDuration;
      ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(250, 204, 21, 0.16)";
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius * p, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.phase === "active") {
      ctx.fillStyle = "rgba(239, 68, 68, 0.35)";
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = this.phase === "active" ? "#ef4444" : "#facc15";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Unstable wind region that alternates between calm warning and strong gust bursts.
 */
export class UnstableWindRegion extends Obstacle {
  constructor(x, y, w = 220, h = 150, { fx = 320, fy = -60, gustAmplitude = 0.65, gustFrequency = 2.4 } = {}) {
    super(x, y, w, h);
    this.fx = fx;
    this.fy = fy;
    this.gustAmplitude = gustAmplitude;
    this.gustFrequency = gustFrequency;
    this.phase = 0;
  }

  isGusting(time) {
    return Math.sin(time * this.gustFrequency + this.phase) > 0.35;
  }

  toWindZone() {
    return {
      x: this.x,
      y: this.y,
      w: this.w,
      h: this.h,
      fx: this.fx,
      fy: this.fy,
      gustAmplitude: this.gustAmplitude,
      gustFrequency: this.gustFrequency,
      phase: this.phase,
    };
  }

  render(ctx, camera = { x: 0, y: 0 }, time = 0) {
    const px = this.x - camera.x;
    const py = this.y - camera.y;
    const gusting = this.isGusting(time);

    ctx.save();
    ctx.fillStyle = gusting ? "rgba(239, 68, 68, 0.14)" : "rgba(56, 189, 248, 0.1)";
    ctx.strokeStyle = gusting ? "rgba(239, 68, 68, 0.65)" : "rgba(125, 211, 252, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.fillRect(px, py, this.w, this.h);
    ctx.strokeRect(px, py, this.w, this.h);
    ctx.setLineDash([]);

    // Direction chevron indicator
    ctx.fillStyle = gusting ? "#ef4444" : "#7dd3fc";
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(gusting ? "GUST SURGE >>" : "UNSTABLE WIND >", px + this.w / 2, py + 18);
    ctx.restore();
  }
}

export class ObstacleManager {
  constructor(obstacles = []) {
    this.obstacles = obstacles;
  }

  add(obstacle) {
    this.obstacles.push(obstacle);
    return obstacle;
  }

  clear() {
    this.obstacles.length = 0;
  }

  getSolidPlatforms() {
    return this.obstacles.filter((o) => o.isSolid);
  }

  getWindZones() {
    return this.obstacles
      .filter((o) => o instanceof UnstableWindRegion)
      .map((o) => o.toWindZone());
  }

  update(dt, time, player) {
    for (const o of this.obstacles) {
      o.update(dt, time, player);
    }
  }

  checkCollisions(player) {
    if (!player || player.dead) return false;
    let hit = false;
    for (const o of this.obstacles) {
      if (o.isHazard && o.onPlayerCollision(player)) {
        hit = true;
      }
    }
    return hit;
  }

  render(ctx, camera = { x: 0, y: 0 }, time = 0) {
    for (const o of this.obstacles) {
      o.render(ctx, camera, time);
    }
  }
}
