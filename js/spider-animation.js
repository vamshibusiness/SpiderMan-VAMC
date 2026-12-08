// Drives the model's own baked clips (walk / stand / alert) through AnimationMixer.
// Leg cadence is derived from the real ground speed so the feet do not skate.
import * as THREE from 'three';

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class SpiderAnimator {
  constructor(model, clips, cfg) {
    this.cfg = cfg;
    this.mixer = new THREE.AnimationMixer(model);
    const find = n => clips.find(c => c.name === n);
    this.walk = this.mixer.clipAction(find('walk'));
    this.stand = this.mixer.clipAction(find('stand'));
    this.alert = this.mixer.clipAction(find('alert'));
    this.alert.setLoop(THREE.LoopOnce, 1); this.alert.clampWhenFinished = true;
    for (const a of [this.walk, this.stand, this.alert]) { a.enabled = true; a.setEffectiveWeight(0); a.play(); }
    this.stand.setEffectiveWeight(1);
    this.walkW = 0;
    this.alertT = -1;            // seconds into the alert twitch, -1 = inactive
    this.idleTime = 0;
    this.nextAlertIn = 6 + Math.random() * 8;
  }

  /** speed in px/s, turnRate in rad/s */
  update(dt, speed, turnRate, moving) {
    const c = this.cfg;
    // "Effective foot speed": translation plus pivoting (feet still step when turning on the spot).
    const eff = speed + Math.abs(turnRate) * 22 * c.scale * 0.5;
    const targetW = moving || speed > 2 ? smooth(1.5, 14, eff) : 0;
    const k = 1 - Math.exp(-dt * 7);                 // smooth walk<->idle transition
    this.walkW += (targetW - this.walkW) * k;

    // Walk cadence: clip foot speed (model units/s) * scale = px/s at timeScale 1.
    const ts = THREE.MathUtils.clamp(eff / (c.clipFootSpeed * c.scale), 0.25, 3.2);
    this.walk.timeScale = ts;
    this.stand.timeScale = 1;

    // Occasional idle "alert" twitch.
    let alertW = 0;
    if (this.walkW < 0.02) {
      this.idleTime += dt;
      if (this.alertT < 0 && this.idleTime > this.nextAlertIn) { this.alertT = 0; this.alert.reset().play(); }
    } else { this.idleTime = 0; if (this.alertT >= 0) this.alertT = -1; }
    if (this.alertT >= 0) {
      this.alertT += dt;
      const d = this.alert.getClip().duration;
      if (this.alertT >= d) { this.alertT = -1; this.idleTime = 0; this.nextAlertIn = 7 + Math.random() * 10; }
      else { const s = Math.sin(Math.PI * this.alertT / d); alertW = s * s; }
    }

    const idleW = 1 - this.walkW;
    this.walk.setEffectiveWeight(this.walkW);
    this.alert.setEffectiveWeight(idleW * alertW);
    this.stand.setEffectiveWeight(idleW * (1 - alertW));
    this.mixer.update(dt);
    return ts;
  }

  dispose(model) {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(model);
  }
}
