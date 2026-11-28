import * as CANNON from 'cannon-es';

export const G = { WORLD: 1, PROP: 2, PLAYER: 4, ARM: 8 };

const _q = new CANNON.Quaternion(), _qi = new CANNON.Quaternion();
const _sp = new CANNON.Vec3(), _l = new CANNON.Vec3(), _c = new CANNON.Vec3(), _d = new CANNON.Vec3();

// نزدیک‌ترین نقطه روی سطح بدنه به نقطه‌ی p (فقط Box و Sphere)
export function closestPoint(body, p, out) {
  let best = Infinity;
  for (let i = 0; i < body.shapes.length; i++) {
    const sh = body.shapes[i];
    body.quaternion.vmult(body.shapeOffsets[i], _sp); _sp.vadd(body.position, _sp);
    body.quaternion.mult(body.shapeOrientations[i], _q);
    _q.conjugate(_qi);
    p.vsub(_sp, _d); _qi.vmult(_d, _l);
    if (sh.type === CANNON.Shape.types.BOX) {
      const he = sh.halfExtents;
      _c.set(
        Math.max(-he.x, Math.min(he.x, _l.x)),
        Math.max(-he.y, Math.min(he.y, _l.y)),
        Math.max(-he.z, Math.min(he.z, _l.z)));
    } else if (sh.type === CANNON.Shape.types.SPHERE) {
      const len = _l.length();
      if (len > sh.radius) _l.scale(sh.radius / len, _c); else _c.copy(_l);
    } else continue;
    _c.vsub(_l, _d);
    const dist = _d.length();
    if (dist < best) {
      best = dist;
      _q.vmult(_c, out); out.vadd(_sp, out);
    }
  }
  return best;
}
