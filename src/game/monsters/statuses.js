import { PAL } from '../../../vendor/pixelfx/src/core/index.js';
import { VOID_PAL, applyDamageToMonster } from '../skills.js';

export function getActiveStatusList(m) {
  if (!m.statusesMap) return [];
  const tags = [];
  if (m.isElite) {
    if (Array.isArray(m.affixes) && m.affixes.length > 0) {
      for (const a of m.affixes) tags.push(a.toUpperCase());
    } else if (m.affix) {
      tags.push(m.affix.toUpperCase());
    }
  }
  if (m.enraged) tags.push('ENRAGED');
  if (m.staggeredTimer > 0) tags.push('STAGGERED');
  if (m.statusesMap.burning) tags.push('BURNING');
  if (m.statusesMap.frozen) tags.push('FROZEN');
  if (m.statusesMap.stunned) tags.push('STUNNED');
  if (m.statusesMap.bleeding) tags.push('BLEEDING');
  if (m.statusesMap.poisoned) tags.push('POISONED');
  if (m.statusesMap.blighted) tags.push('BLIGHTED');
  if (m.statusesMap.cursed) tags.push('CURSED');
  if (m.statusesMap.searing) tags.push('SEARING');
  return tags;
}

export function updateMonsterStatuses(m, dt, ctx) {
  const map = m.statusesMap;
  if (!map) return;
  const curseMult = map.cursed ? 1.35 : 1.0;

  if (map.burning) {
    const b = map.burning;
    b.timer -= dt;
    b.tickTimer -= dt;
    if (b.tickTimer <= 0 && m.hp > 0) {
      b.tickTimer = 0.6;
      applyDamageToMonster(
        m,
        Math.round(6 * curseMult),
        {
          knockback: 0,
          isDot: true,
          skin: 'char',
          palette: PAL.fire,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (b.timer <= 0) {
      b.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-burning');
      delete map.burning;
    }
  }

  if (map.frozen) {
    const f = map.frozen;
    f.timer -= dt;
    if (f.solidTimer > 0) {
      f.solidTimer = Math.max(0, f.solidTimer - dt);
    }
    if (f.timer <= 0) {
      f.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-frozen');
      delete map.frozen;
    }
  }

  if (map.stunned) {
    const s = map.stunned;
    s.timer -= dt;
    if (s.timer <= 0) {
      s.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-stunned');
      delete map.stunned;
    }
  }

  if (map.bleeding) {
    const bl = map.bleeding;
    bl.timer -= dt;
    bl.tickTimer -= dt;
    if (bl.tickTimer <= 0 && m.hp > 0) {
      bl.tickTimer = 0.5;
      const tickDmg = Math.max(4, Math.round(4 * (bl.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'flash',
          palette: PAL.blood,
          silent: true,
        },
        ctx
      );
    }
    if (bl.timer <= 0) {
      bl.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-bleeding');
      delete map.bleeding;
    }
  }

  if (map.poisoned) {
    const ps = map.poisoned;
    ps.timer -= dt;
    ps.tickTimer -= dt;
    if (ps.tickTimer <= 0 && m.hp > 0) {
      ps.tickTimer = 0.55;
      const tickDmg = Math.max(5, Math.round(5 * (ps.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'poison',
          palette: PAL.poison,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (ps.timer <= 0) {
      ps.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-poisoned');
      delete map.poisoned;
    }
  }

  if (map.blighted) {
    const blg = map.blighted;
    blg.timer -= dt;
    blg.tickTimer -= dt;
    if (blg.tickTimer <= 0 && m.hp > 0) {
      blg.tickTimer = 0.5;
      const tickDmg = Math.max(5, Math.round(5 * (blg.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'char',
          palette: VOID_PAL,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (blg.timer <= 0) {
      blg.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-blighted');
      delete map.blighted;
    }
  }

  if (map.cursed) {
    const cu = map.cursed;
    cu.timer -= dt;
    if (cu.timer <= 0) {
      cu.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-cursed');
      delete map.cursed;
    }
  }

  if (map.searing) {
    const se = map.searing;
    se.timer -= dt;
    if (se.timer <= 0) {
      se.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-searing');
      delete map.searing;
    }
  }
}
