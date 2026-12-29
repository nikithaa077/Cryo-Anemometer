export const SURFACE_PROFILES = Object.freeze({
  metal: {
    accel: 2400,
    decel: 2200,
    maxSpeed: 340,
    friction: 0.22,
  },
  ice: {
    accel: 950,
    decel: 240,
    maxSpeed: 390,
    friction: 0.035,
  },
  air: {
    accel: 1350,
    decel: 260,
    maxSpeed: 360,
    friction: 0.03,
  },
});

export class Player {
  constructor(x = 120, y = 400) {
    // Spatial / physics body
    this.x = x;
    this.y = y;
    this.w = 34;
    this.h = 48;
    this.vx = 0;
    this.vy = 0;
    this.mass = 1;
    this.windScale = 1;
    this.applyDrag = false; // Handled manually for ice/metal surface tuning

    // Ground & surface contact
    this.grounded = false;
    this.hitCeiling = false;
    this.wallLeft = false;
    this.wallRight = false;
    this.surfaceType = "metal"; // "metal" | "ice"
    this.facing = 1; // 1 = right, -1 = left

    // Coyote-time & Double Jump
    this.coyoteDuration = 0.12;
    this.coyoteTimer = 0;
    this.jumpSpeed = 590;
    this.maxJumps = 2;
    this.jumpsRemaining = this.maxJumps;

    // Cryo-Dash
    this.dashSpeed = 760;
    this.dashDuration = 0.18;
    this.dashCooldown = 0.85;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashDir = 1;
    this.dashTrail = [];

    // Hull lives & Invulnerability frames
    this.maxLives = 3;
    this.lives = this.maxLives;
    this.invulnDuration = 1.4;
    this.invulnTimer = 0;
    this.dead = false;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get isInvulnerable() {
    return this.invulnTimer > 0;
  }

  get canDash() {
    return this.dashCooldownTimer <= 0 && !this.isDashing && !this.dead;
  }

  reset(x = 120, y = 400) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.hitCeiling = false;
    this.wallLeft = false;
    this.wallRight = false;
    this.surfaceType = "metal";
    this.facing = 1;
    this.coyoteTimer = 0;
    this.jumpsRemaining = this.maxJumps;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashTrail.length = 0;
    this.lives = this.maxLives;
    this.invulnTimer = 0;
    this.dead = false;
  }

  detectSurface(platforms) {
    if (!this.grounded) return "air";
    const footY = this.y + this.h;
    for (const p of platforms) {
      const horizOverlap = this.x < p.x + p.w && this.x + this.w > p.x;
      const onTop = Math.abs(footY - p.y) <= 2.5;
      if (horizOverlap && onTop) {
        return p.surface === "ice" ? "ice" : "metal";
      }
    }
    return "metal";
  }

  tryJump() {
    if (this.dead) return false;

    const canGroundJump = this.grounded || this.coyoteTimer > 0;
    if (canGroundJump) {
      this.vy = -this.jumpSpeed;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpsRemaining = this.maxJumps - 1;
      return true;
    }

    if (this.jumpsRemaining > 0) {
      this.vy = -this.jumpSpeed * 0.92;
      this.jumpsRemaining -= 1;
      return true;
    }

    return false;
  }

  tryDash(dirInput = 0) {
    if (!this.canDash) return false;

    this.dashDir = dirInput !== 0 ? Math.sign(dirInput) : this.facing;
    this.facing = this.dashDir;
    this.dashTimer = this.dashDuration;
    this.dashCooldownTimer = this.dashCooldown;
    this.vx = this.dashDir * this.dashSpeed;
    this.vy = 0;
    return true;
  }

  takeDamage(amount = 1, knockbackDir = 0) {
    if (this.isInvulnerable || this.dead) return false;

    this.lives = Math.max(0, this.lives - amount);
    this.invulnTimer = this.invulnDuration;

    if (knockbackDir !== 0) {
      this.vx = Math.sign(knockbackDir) * 260;
      this.vy = -260;
    }

    if (this.lives <= 0) {
      this.dead = true;
    }

    return true;
  }

  heal(amount = 1) {
    if (this.dead) return;
    this.lives = Math.min(this.maxLives, this.lives + amount);
  }

  /**
   * Updates player controls, timers, surface physics, and resolves against PhysicalEngine.
   * `input`: { moveX: -1|0|1, jumpPressed?: boolean, dashPressed?: boolean }
   */
  update(input, dt, physics, platforms = [], windZones = [], time = 0) {
    if (this.dead) return;

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.dashCooldownTimer > 0) this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);

    if (this.grounded) {
      this.coyoteTimer = this.coyoteDuration;
      this.jumpsRemaining = this.maxJumps;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const moveX = input?.moveX ?? 0;
    if (moveX !== 0 && !this.isDashing) {
      this.facing = Math.sign(moveX);
    }

    if (input?.dashPressed) {
      this.tryDash(moveX);
    }

    if (input?.jumpPressed) {
      this.tryJump();
    }

    // Active surface profile
    this.surfaceType = this.detectSurface(platforms);
    const profile = SURFACE_PROFILES[this.surfaceType] ?? SURFACE_PROFILES.metal;

    if (this.isDashing) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDir * this.dashSpeed;
      this.vy = 0;

      this.dashTrail.push({ x: this.x, y: this.y, life: 0.16 });
      if (this.dashTrail.length > 8) this.dashTrail.shift();

      // Still resolve platform collisions during dash without gravity
      physics.resolvePlatforms(this, platforms, dt);
    } else {
      // Horizontal acceleration / deceleration tuned for ice vs metal
      if (moveX !== 0) {
        this.vx += moveX * profile.accel * dt;
        const speedLimit = Math.max(profile.maxSpeed, Math.abs(this.vx) - profile.decel * 0.15 * dt);
        if (Math.abs(this.vx) > speedLimit) {
          this.vx = Math.sign(this.vx) * speedLimit;
        }
      } else {
        const drop = profile.decel * dt;
        if (Math.abs(this.vx) <= drop) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * drop;
        }
      }

      physics.stepBody(this, platforms, windZones, dt, time);
    }

    // Fade cryo-dash trail
    for (let i = this.dashTrail.length - 1; i >= 0; i--) {
      this.dashTrail[i].life -= dt;
      if (this.dashTrail[i].life <= 0) this.dashTrail.splice(i, 1);
    }
  }

  render(ctx, camera = { x: 0, y: 0 }) {
    const ox = -camera.x;
    const oy = -camera.y;

    // Cryo-dash afterimages
    for (const ghost of this.dashTrail) {
      const alpha = Math.max(0, ghost.life / 0.16) * 0.45;
      ctx.fillStyle = `rgba(125, 211, 252, ${alpha})`;
      ctx.fillRect(ghost.x + ox, ghost.y + oy, this.w, this.h);
    }

    // Invulnerability blink
    if (this.isInvulnerable && Math.floor(this.invulnTimer * 16) % 2 === 0) {
      return;
    }

    const px = this.x + ox;
    const py = this.y + oy;

    // Hull body
    ctx.fillStyle = this.isDashing ? "#bae6fd" : "#38bdf8";
    ctx.fillRect(px, py, this.w, this.h);

    // Visor showing facing direction
    const visorW = 14;
    const visorX = this.facing > 0 ? px + this.w - visorW - 4 : px + 4;
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(visorX, py + 10, visorW, 9);

    // Subtle border
    ctx.strokeStyle = "rgba(224, 242, 254, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, this.w, this.h);
  }
}
