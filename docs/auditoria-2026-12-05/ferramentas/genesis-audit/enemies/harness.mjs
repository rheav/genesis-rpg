// Headless combat harness: real monsters.js + real dungeon scene, mock player.
import { createMonsterManager, applyEliteAffix, applyTormentScaling } from './snap/src/game/monsters.js';
import { createDungeonScene } from './snap/src/world/dungeons.js';

export function makeWorld({ dungeon = 'crypt_courtyard', torment = 0 } = {}) {
  const scene = createDungeonScene(dungeon);
  scene.vanguardCleared = true;
  const mgr = createMonsterManager();
  const sceneManager = { activeScene: scene, tormentLevel: torment, clampPos: (x, z, r) => scene.clampPos(x, z, r), isWallBlocked: scene.isWallBlocked };
  const ctx = { sceneManager, monsterManager: mgr, camera: { zScale: scene.zScale ?? 1 } };
  mgr.mode = 'dungeon'; mgr.activeScene = scene;
  return { scene, mgr, ctx };
}

export function makePlayer(x, z, { speed = 86, maxHp = 140, iframes = 0.58 } = {}) {
  const p = {
    id: 'knight', wx: x, wz: z, wy: 0, vx: 0, vz: 0, radius: 10, hp: 1e9, maxHp, resource: 100, maxResource: 100,
    invulnTimer: 0, defending: false, speed, gold: 0, kills: 0, level: 1, xp: 0, xpToNext: 1e12, mods: {}, quests: null,
    dmgTaken: 0, hits: 0, hitLog: [],
    takeDamage(dmg, fx, fz, c, attacker) {
      if (p.hp <= 0 || p.invulnTimer > 0) return false;
      p.hp -= dmg; p.dmgTaken += dmg; p.hits++; p.invulnTimer = iframes;
      p.hitLog.push({ t: p._t, dmg, by: attacker?.kind || 'env' });
      const dx = p.wx - fx, dz = p.wz - fz, d = Math.hypot(dx, dz) || 1;
      p.vx += (dx / d) * 135; p.vz += (dz / d) * 55;
      return true;
    },
    gainXp(v) { p.xp += v; },
  };
  return p;
}

export function stepPlayer(p, dt, ctx, move = null) {
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (move) { p.wx += move.x * p.speed * dt; p.wz += move.z * p.speed * dt; }
  if (Math.abs(p.vx) > 0.5 || Math.abs(p.vz) > 0.5) { p.wx += p.vx * dt; p.wz += p.vz * dt; const k = Math.exp(-10 * dt); p.vx *= k; p.vz *= k; } else { p.vx = 0; p.vz = 0; }
  const c = ctx.sceneManager.clampPos(p.wx, p.wz, p.radius); p.wx = c.wx; p.wz = c.wz;
}

export function spawn(mgr, ctx, kind, x, z, { levelScale = 1, elite = false, affix = null } = {}) {
  return mgr.spawnFromCampSpec({ id: `${kind}-${Math.random()}`, kind, wx: x, wz: z, levelScale, aggroed: true, aggroRadius: 999, leashRadius: 0, elite, affix }, ctx, null, false);
}
