// Lightweight steering model for the cursor-following spider.
// The pointer is only a *destination*. The spider has its own position, heading,
// speed and turn rate, each of which can only change at a limited rate, so it can
// never jump or teleport no matter how fast the pointer moves.
//
// Ground plane convention: x = screen right, z = screen down, heading 0 faces +z
// (the model's forward axis), heading grows toward +x.

const TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class SpiderPhysics {
  constructor(cfg, x = 0, z = 0, heading = 0) {
    this.cfg = cfg;
    this.x = x; this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.turnRate = 0;
    this.moving = false;
    this.distance = 0;
    this.headingError = 0;
  }

  /** @param {number} tx target x  @param {number} tz target z  @param {number} dt seconds */
  update(dt, tx, tz) {
    const c = this.cfg;
    dt = Math.min(dt, 0.05);                       // frame-time clamp: no big steps after a stall
    const dx = tx - this.x, dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    this.distance = dist;

    // Hysteresis so a jittering pointer does not make it twitch around the target.
    if (!this.moving && dist > c.startRadius) this.moving = true;
    else if (this.moving && dist < c.stopRadius) this.moving = false;

    let desiredTurn = 0;
    let desiredSpeed = 0;
    if (this.moving) {
      const want = Math.atan2(dx, dz);
      const err = wrap(want - this.heading);
      this.headingError = err;
      // Proportional turn toward the target, capped.
      desiredTurn = clamp(err * 3.2, -c.maxTurnRate, c.maxTurnRate);
      // Walk forward only as far as it faces the target; pivot in place when facing away.
      const align = Math.max(0, Math.cos(err));
      // Braking curve: the speed from which we can still stop at the pointer.
      const brake = Math.sqrt(2 * c.decel * Math.max(0, dist - c.stopRadius));
      desiredSpeed = Math.min(c.maxSpeed, brake) * align * align;
    } else {
      this.headingError = 0;
    }

    // Turn rate and speed approach their targets with limited acceleration.
    const dTurn = clamp(desiredTurn - this.turnRate, -c.turnAccel * dt, c.turnAccel * dt);
    this.turnRate += dTurn;
    this.heading = wrap(this.heading + this.turnRate * dt);

    const dv = desiredSpeed - this.speed;
    this.speed += clamp(dv, -c.decel * dt, c.accel * dt);
    this.speed = clamp(this.speed, 0, c.maxSpeed);   // absolute guarantee

    // Move along the *heading* (not straight at the target) => natural arcs.
    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;
  }
}
