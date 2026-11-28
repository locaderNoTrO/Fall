import * as CANNON from 'cannon-es';
import { G, closestPoint } from './physics.js';
import { createCharacter, makeLabel } from './character.js';
import { sfx } from './audio.js';

const UP = new CANNON.Vec3(0, 1, 0);
const FWD = new CANNON.Vec3(0, 0, -1);
const ZERO = new CANNON.Vec3(0, 0, 0);
const RIDE = 1.0;        // ارتفاع مرکز بدن از زمین
const SPEED = 4.3;
const JUMP = 4.7;
const ARM_REACH = 0.74;

export class Player {
  constructor(game, { color, name, torsoMass = 40, speed = SPEED, canGrab = true, npc = false }) {
    this.game = game;
    const W = game.world;
    this.mass = torsoMass + 6;
    this.speed = speed;
    this.canGrab = canGrab;
    this.npc = npc;
    this.stunned = false; // یکی گرفته و بلندش کرده
    this.knock = 0;       // پرت شده / شل و ول تا وقتی بخوره زمین
    this.climbT = 0;
    // بدن تپل: لگن + شکم + سینه + سر
    const t = this.torso = new CANNON.Body({
      mass: torsoMass, material: game.mats.player, linearDamping: 0.02, angularDamping: 0.2,
      collisionFilterGroup: G.PLAYER, collisionFilterMask: G.WORLD | G.PROP | G.PLAYER,
    });
    t.addShape(new CANNON.Sphere(0.32), new CANNON.Vec3(0, -0.3, 0));
    t.addShape(new CANNON.Sphere(0.43), new CANNON.Vec3(0, 0.04, 0));
    t.addShape(new CANNON.Sphere(0.36), new CANNON.Vec3(0, 0.4, 0));
    t.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(0, 0.88, 0));
    t.userData = { player: this };
    W.addBody(t);

    this.arms = [this._makeArm(-1), this._makeArm(1)]; // 0 = چپ، 1 = راست

    this.vis = createCharacter(color);
    this.vis.addTo(game.scene);
    if (name) { this.label = makeLabel(name); game.scene.add(this.label); }

    this.input = { mx: 0, my: 0, jump: false, grab: [false, false], yaw: 0, pitch: 0 };
    this.grounded = false;
    this.jumpT = 0;
    this.facing = 0;
    this.walkPhase = 0;
    this.lastVy = 0;
    this.res = new CANNON.RaycastResult();
    this.tmp = Array.from({ length: 8 }, () => new CANNON.Vec3());
    this.grabPoint = new CANNON.Vec3();
  }

  _makeArm(side) {
    const W = this.game.world;
    const b = new CANNON.Body({
      mass: 3, material: this.game.mats.hand, linearDamping: 0.1, angularDamping: 0.5,
      collisionFilterGroup: G.ARM, collisionFilterMask: G.WORLD | G.PROP,
    });
    b.addShape(new CANNON.Sphere(0.13), new CANNON.Vec3(0, 0.16, 0));
    b.addShape(new CANNON.Sphere(0.13), new CANNON.Vec3(0, -0.06, 0));
    b.addShape(new CANNON.Sphere(0.15), new CANNON.Vec3(0, -0.28, 0));
    b.userData = { player: this, arm: true };
    const shoulderLocal = new CANNON.Vec3(side * 0.53, 0.45, 0);
    const joint = new CANNON.PointToPointConstraint(this.torso, shoulderLocal, b, new CANNON.Vec3(0, 0.33, 0));
    W.addBody(b);
    W.addConstraint(joint);
    return { body: b, side, shoulderLocal, joint, grabC: null, grabBody: null, active: false, handLocal: new CANNON.Vec3(0, -0.3, 0) };
  }

  placeAt(x, y, z, yaw = 0) {
    const t = this.torso, v = this.tmp[0];
    t.position.set(x, y, z);
    t.velocity.setZero(); t.angularVelocity.setZero();
    t.quaternion.setFromAxisAngle(UP, yaw);
    for (const a of this.arms) {
      this.release(a);
      t.pointToWorldFrame(a.shoulderLocal, v);
      a.body.position.set(v.x, v.y - 0.33, v.z);
      a.body.quaternion.copy(t.quaternion);
      a.body.velocity.setZero(); a.body.angularVelocity.setZero();
    }
    this.facing = yaw;
    this.input.yaw = yaw;
    this.knock = 0; this.stunned = false;
  }

  release(a, thrown = false) {
    if (a.grabC && thrown) {
      // پرت کردن: با سرعت دست و جهت نگاه شوت میشه
      const b = a.grabBody, ud = b.userData || {};
      const other = this.arms.find((o) => o !== a && o.grabBody === b && o.active);
      const now = performance.now();
      if (!other && b.type === CANNON.Body.DYNAMIC && !(ud.thrownAt && now - ud.thrownAt < 200)) {
        ud.thrownAt = now; b.userData = ud;
        const yaw = this.input.yaw, p = Math.max(-0.2, this.input.pitch + 0.5);
        const k = ud.player ? 5.5 : 2.5;
        b.velocity.x += -Math.sin(yaw) * Math.cos(p) * k;
        b.velocity.z += -Math.cos(yaw) * Math.cos(p) * k;
        b.velocity.y += (ud.player ? 2.5 : 1) + Math.max(0, Math.sin(p)) * k * 0.6;
        if (ud.player) { ud.player.knock = 1.4; b.angularVelocity.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6); }
      }
    }
    if (a.grabC) {
      this.game.world.removeConstraint(a.grabC);
      a.grabC = null; a.grabBody = null;
    }
  }

  isHolding(body) { return this.arms.some((a) => a.grabBody === body); }

  // هر گام فیزیک صدا زده می‌شود
  physicsStep(dt) {
    const t = this.torso, inp = this.input, W = this.game.world;
    const [v1, v2, v3, v4, v5, v6] = this.tmp;
    this.jumpT -= dt;

    // ---- فنر ایستادن (پاها) ----
    v1.copy(t.position); v2.set(t.position.x, t.position.y - 1.5, t.position.z);
    this.res.reset();
    W.raycastClosest(v1, v2, { collisionFilterMask: G.WORLD | G.PROP, skipBackfaces: true }, this.res);
    let grounded = false;
    let gvx = 0, gvz = 0;
    // حالت شل و ول: وقتی بلندت کردن یا پرتت کردن. دست‌ها هنوز کار می‌کنن
    const holdingStatic = this.arms.some((a) => a.grabC && a.grabBody.type === CANNON.Body.STATIC);
    if (!this.stunned && this.knock > 0) {
      const nearGround = this.res.hasHit && this.res.distance < RIDE + 0.35;
      const slow = t.velocity.length() < 2.2;
      if ((nearGround && slow) || holdingStatic) this.knock -= dt;
      else this.knock = Math.max(this.knock, 0.5); // تا وقتی تو هواست بلند نمی‌شه
    }
    const ragdoll = this.stunned || this.knock > 0;
    if (!ragdoll && this.res.hasHit && this.jumpT <= 0 && this.res.distance < RIDE + 0.25) {
      grounded = true;
      const gb = this.res.body;
      const gvy = gb.type === CANNON.Body.STATIC ? 0 : gb.velocity.y;
      if (gb.type === CANNON.Body.KINEMATIC) { gvx = gb.velocity.x; gvz = gb.velocity.z; }
      const vy = t.velocity.y - gvy;
      const a = 9.82 + 260 * (RIDE - this.res.distance) - 26 * vy;
      const F = Math.max(0, Math.min(this.mass * a, this.mass * 60));
      v3.set(0, F, 0); t.applyForce(v3, ZERO);
      if (gb.type === CANNON.Body.DYNAMIC && !this.isHolding(gb)) {
        v3.set(0, -F * 0.5, 0);
        this.res.hitPointWorld.vsub(gb.position, v4);
        gb.applyForce(v3, v4);
      }
    }
    if (grounded && !this.grounded && this.lastVy < -4.5) sfx.land(-this.lastVy / 4);
    this.grounded = grounded;
    this.lastVy = t.velocity.y;

    // ---- راه رفتن ----
    const yaw = inp.yaw, sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = -sy, fz = -cy, rx = cy, rz = -sy;
    const mag = Math.min(1, Math.hypot(inp.mx, inp.my));
    const dvx = (rx * inp.mx + fx * inp.my) * this.speed;
    const dvz = (rz * inp.mx + fz * inp.my) * this.speed;
    let Fx = 0, Fz = 0;
    if (this.climbT > 0) { this.climbT -= dt; }
    else if (!ragdoll && (grounded || mag > 0.05)) {
      const k = grounded ? 9 : 1.6;
      Fx = this.mass * (dvx + gvx - t.velocity.x) * k;
      Fz = this.mass * (dvz + gvz - t.velocity.z) * k;
      const fmax = this.mass * (grounded ? 30 : 5);
      const fm = Math.hypot(Fx, Fz);
      if (fm > fmax) { Fx *= fmax / fm; Fz *= fmax / fm; }
    }
    v3.set(Fx, 0, Fz); t.applyForce(v3, ZERO);

    // ---- پرش ----
    if (!ragdoll && inp.jump && grounded && this.jumpT <= -0.15) {
      t.velocity.y = Math.max(t.velocity.y, 0) + JUMP;
      this.jumpT = 0.3;
      this.grounded = false;
      sfx.jump();
    }

    // ---- جهت بدن ----
    // بدن فقط با جوی‌استیک می‌چرخه؛ چرخوندن دوربین بازیکن رو نمی‌چرخونه
    if (mag > 0.1 && !ragdoll) this.facing = Math.atan2(-dvx, -dvz);

    // ---- صاف نگه داشتن بدن (حالت شل و ول) ----
    t.quaternion.vmult(UP, v1);
    v1.cross(UP, v2);
    const w = t.angularVelocity;
    const kp = ragdoll ? 35 : grounded ? 1100 : 420, kd = ragdoll ? 4 : grounded ? 130 : 55;
    v3.set(v2.x * kp - w.x * kd, 0, v2.z * kp - w.z * kd);
    t.quaternion.vmult(FWD, v4);
    const cur = Math.atan2(-v4.x, -v4.z);
    let e = this.facing - cur; e = Math.atan2(Math.sin(e), Math.cos(e));
    v3.y = ragdoll ? 0 : e * (grounded ? 320 : 140) - w.y * 45;
    t.torque.vadd(v3, t.torque);

    // ---- دست‌ها ----
    // دست هر طرف که نشونه بگیری میره، ولی همیشه یه کم میاد بالا
    const armPitch = Math.max(-1.0, Math.min(1.45, inp.pitch + 0.5));
    const cp = Math.cos(armPitch), sp = Math.sin(armPitch);
    for (let i = 0; i < 2; i++) {
      const a = this.arms[i];
      a.active = !!inp.grab[i];
      if (!a.active) { if (a.grabC) this.release(a, true); continue; }
      t.pointToWorldFrame(a.shoulderLocal, v1);              // شانه
      let dx = fx * cp + rx * a.side * 0.16, dy = sp, dz = fz * cp + rz * a.side * 0.16;
      const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      v5.set(v1.x + dx * ARM_REACH, v1.y + dy * ARM_REACH, v1.z + dz * ARM_REACH); // هدف
      a.body.pointToWorldFrame(a.handLocal, v2);             // کف دست
      a.body.getVelocityAtWorldPoint(v2, v4);
      v4.vsub(t.velocity, v4);
      v5.vsub(v2, v6);
      v6.scale(900, v6);
      v4.scale(40, v4);
      v6.vsub(v4, v6);
      // اگه یه آدم رو دو دستی گرفتی، قوی‌تر بلندش می‌کنی
      const twoHandChar = a.grabC && a.grabBody.userData && a.grabBody.userData.player && this.arms.every((o) => o.grabBody === a.grabBody);
      const maxF = twoHandChar ? 820 : a.grabC ? 560 : 300;
      const fl = v6.length(); if (fl > maxF) v6.scale(maxF / fl, v6);
      v2.vsub(a.body.position, v3);
      a.body.applyForce(v6, v3);
      // نیروی واکنش روی بدن: وقتی دیوار رو گرفتی و پایین نگاه کنی، خودت رو بالا می‌کشی
      const s = a.grabC ? (a.grabBody.type === CANNON.Body.DYNAMIC ? 0.6 : 1) : 0.3;
      v6.scale(-s, v6);
      v1.vsub(t.position, v3);
      t.applyForce(v6, v3);
      if (!a.grabC && this.canGrab) this.tryGrab(a, v2);
    }
  }

  tryGrab(a, hand) {
    const W = this.game.world;
    let best = null, bestD = 0.27;
    const p = this.tmp[7];
    for (const b of W.bodies) {
      if (b === this.torso || b.collisionFilterGroup === G.ARM) continue;
      if (b.userData && b.userData.noGrab) continue;
      if (b.position.distanceTo(hand) > b.boundingRadius + 0.4) continue;
      const d = closestPoint(b, hand, p);
      if (d < bestD) { bestD = d; best = b; this.grabPoint.copy(p); }
    }
    if (!best) return;
    const pivA = new CANNON.Vec3(), pivB = new CANNON.Vec3();
    a.body.pointToLocalFrame(this.grabPoint, pivA);
    best.pointToLocalFrame(this.grabPoint, pivB);
    const c = new CANNON.PointToPointConstraint(a.body, pivA, best, pivB, 5000);
    W.addConstraint(c);
    a.grabC = c; a.grabBody = best;
    sfx.grab();
  }

  updateVisual(dt) {
    const t = this.torso, V = this.vis;
    V.torso.position.copy(t.position);
    V.torso.quaternion.copy(t.quaternion);
    for (let i = 0; i < 2; i++) {
      V.arms[i].position.copy(this.arms[i].body.position);
      V.arms[i].quaternion.copy(this.arms[i].body.quaternion);
    }
    const v = this.tmp[0]; t.quaternion.vmult(FWD, v);
    const yaw = Math.atan2(-v.x, -v.z);
    V.legsRoot.position.set(t.position.x, t.position.y - 0.36, t.position.z);
    V.legsRoot.rotation.set(0, yaw, 0);
    const speed = Math.hypot(t.velocity.x, t.velocity.z);
    if (this.grounded) {
      const prev = this.walkPhase;
      this.walkPhase += dt * speed * 3.3;
      if (speed > 0.8 && Math.floor(prev / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) sfx.step();
      const sw = Math.sin(this.walkPhase) * Math.min(0.85, speed * 0.2);
      V.legs[0].rotation.x = sw; V.legs[1].rotation.x = -sw;
    } else {
      const k = 1 - Math.exp(-6 * dt), tt = performance.now() * 0.006;
      V.legs[0].rotation.x += (0.45 + Math.sin(tt) * 0.15 - V.legs[0].rotation.x) * k;
      V.legs[1].rotation.x += (-0.15 + Math.cos(tt) * 0.15 - V.legs[1].rotation.x) * k;
    }
    if (this.label) this.label.position.set(t.position.x, t.position.y + 1.55, t.position.z);
  }

  dispose() {
    const W = this.game.world;
    for (const a of this.arms) { this.release(a); W.removeConstraint(a.joint); W.removeBody(a.body); }
    W.removeBody(this.torso);
    this.vis.removeFrom(this.game.scene);
    if (this.label) this.game.scene.remove(this.label);
  }
}
