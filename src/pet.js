// Питомец: бегает за героем и приносит всё, что подбирается само
import { G, R, angDiff, dist2 } from './util.js';
import { E } from './engine.js';
import { fx } from './fx.js';
import { Rig } from './anim.js';
import { PROTO } from './chars.js';
import { take, autoLoot } from './combat.js';

export const PETS = { ember: ['Уголёк', () => PROTO.fiend(1), 'demon', 0.44, 0xd05010], bone: ['Костяшка', () => PROTO.skeleton(0), 'melee', 0.44, 0x1c8a70], web: ['Паучок', () => PROTO.spider(0), 'spider', 0.42, 0x508010], none: ['Без питомца'] };
let q = null;
export function dropPet() { if (!q) return; E.scene.remove(q.rig.root); q.rig.mesh.skeleton.dispose(); q.rig.mat.dispose(); q = null; }
export const petAt = () => q;
export function updatePet(dt) {
  const p = G.player, k = G.ui.opt.pet, d = PETS[k]; if (!d?.[1] || G.state !== 'play') return dropPet(); const w = G.world;
  if (q?.k !== k) { dropPet(); const rig = new Rig(d[1](), { rim: d[4] }); rig.style = d[2]; rig.root.scale.setScalar(d[3]); E.scene.add(rig.root); q = { k, rig, x: p.x, z: p.z, r: 0.2, ry: 0, w: null, g: null, seek: 0, stuck: 0, no: new WeakSet() }; }
  if (q.w !== w || dist2(q, p) > 17) { const f = w.findFree(p.x, p.z, 0.25, 1.4); q.w = w; q.x = f.x; q.z = f.z; q.g = null; fx.smoke(q.x, 0.2, q.z, 2, [0.16, 0.14, 0.12], 0.4); }
  if (q.g && (q.g.gone || dist2(q.g, p) > 15)) q.g = null;
  if (!q.g && !p.dead && (q.seek -= dt) <= 0) { q.seek = 0.2; let b = 14; for (const g of G.loot) { if (g.gone || g.t < 0.7 || !autoLoot(g) || q.no.has(g) || dist2(g, p) > 14) continue; const l = dist2(g, q); if (l < b && w.los(q.x, q.z, g.x, g.z)) { b = l; q.g = g; } } q.stuck = 0; }
  const g = q.g, tx = g ? g.x : p.x - Math.sin(p.ry + 0.9) * 1.5, tz = g ? g.z : p.z - Math.cos(p.ry + 0.9) * 1.5, dx = tx - q.x, dz = tz - q.z, l = Math.hypot(dx, dz) || 1, st = { sp: 0, fwd: 1, time: G.time };
  if (g && l < 0.55) { if (!take(g)) q.no.add(g); q.g = null; q.seek = 0; }
  else if (l > (g ? 0.2 : 0.7)) {
    const v = g ? 11 : Math.min(12, l * 3.2 + 1), o = { x: dx / l, z: dz / l }; if (!g && l > 3 && p.flow && !w.los(q.x, q.z, p.x, p.z)) w.steer(q.x, q.z, o, p.flow); w.avoid(q.x, q.z, q.r, o); const x = q.x, z = q.z; q.x += o.x * v * dt; q.z += o.z * v * dt; w.collide(q); st.sp = Math.min(1.1, v / 7); q.ry += angDiff(q.ry, Math.atan2(o.x, o.z)) * (1 - Math.exp(-14 * dt));
    if (g && Math.hypot(q.x - x, q.z - z) < v * dt * 0.3 && (q.stuck += dt) > 0.5) { q.no.add(g); q.g = null; }
  }
  q.rig.root.position.set(q.x, 0, q.z); q.rig.root.rotation.y = q.ry; q.rig.update(dt, st); if (k === 'ember' && R() < dt * 9) fx.A.add({ x: q.x, y: 0.5, z: q.z, vy: 0.9, c: [3, 0.9, 0.2], a: 0.6, s0: 0.1, s1: 0.02, life: 0.6 });
}
