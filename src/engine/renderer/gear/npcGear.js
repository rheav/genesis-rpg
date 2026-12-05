import { drawBackCloak, drawPauldron, setGear } from './gearCore.js';
import { GEAR } from '../palette.js';

export function drawNpcFrontGear(frame, map, kind, joints, sx, sy, aim3d) {
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const wy = joints.waist[1];
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  if (kind === 'npc_blacksmith') {
    if (frontVisible) {
      const bx = Math.round(aim3d.fwdX * 1.4);
      setGear(map, hx + bx, hy + 1.5, GEAR.leatherDark);
      setGear(map, hx + aim3d.fwdX * 1.0, hy + 2.5, GEAR.leatherDark);
      for (let py = Math.round(chestY); py <= Math.round(wy + 6); py++) {
        const hw = py > wy ? 3.6 : 3.0;
        for (let dx = -Math.floor(hw); dx <= Math.floor(hw); dx++) {
          setGear(map, chestX + dx, py, dx < 0 ? GEAR.apronHi : dx === Math.floor(hw) ? GEAR.apronDark : GEAR.apronMid);
        }
      }
      setGear(map, chestX + aim3d.faceSign * 2, Math.round(chestY) - 1, GEAR.apronHi);
      setGear(map, chestX - aim3d.faceSign * 2, Math.round(chestY) - 1, GEAR.apronHi);
    } else {
      for (let dx = -3; dx <= 3; dx++) {
        setGear(map, chestX + dx, Math.round(wy), GEAR.apronDark);
      }
      setGear(map, chestX - 2, Math.round(chestY), GEAR.apronMid);
      setGear(map, chestX + 2, Math.round(chestY), GEAR.apronMid);
      setGear(map, chestX - 1, Math.round(chestY) + 2, GEAR.apronMid);
      setGear(map, chestX + 1, Math.round(chestY) + 2, GEAR.apronMid);
    }
  } else if (kind === 'npc_alchemist') {
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        setGear(map, hx - 1.2 + aim3d.fwdX * 0.8, hy - 0.5, GEAR.alchFlaskHi);
        setGear(map, hx + 1.2 + aim3d.fwdX * 0.8, hy - 0.5, GEAR.alchFlaskHi);
      } else {
        setGear(map, hx + aim3d.fwdX * 1.8, hy - 0.5, GEAR.alchFlaskHi);
        setGear(map, hx + aim3d.fwdX * 1.0, hy - 0.5, GEAR.alchFlask);
      }
    }
    for (let dx = -4; dx <= 4; dx++) {
      setGear(map, joints.neck[0] + dx, joints.neck[1] + 1, frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.alchHi);
      setGear(map, joints.waist[0] + dx, Math.round(wy), frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.alchDark);
    }
    for (let py = Math.round(chestY + 1); py <= Math.round(wy + 5); py++) {
      for (let dx = -3; dx <= 3; dx++) {
        setGear(map, chestX + dx, py, dx < 0 ? GEAR.alchHi : dx > 1 ? GEAR.alchDark : GEAR.alchMid);
      }
    }
  } else if (kind === 'npc_commander') {
    if (cloakInFront) {
      drawBackCloak(map, joints, aim3d, GEAR.cmdMid, GEAR.cmdDark, 14, 0);
    }
    setGear(map, cx, cy - 1, GEAR.gold);
    setGear(map, cx - aim3d.fwdX, cy - 2, GEAR.cmdHi);
    setGear(map, cx, cy - 2, GEAR.gold);
    setGear(map, cx - aim3d.fwdX * 2, cy - 2, GEAR.cmdHi);
    setGear(map, cx - aim3d.fwdX * 3, cy - 1, GEAR.cmdMid);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 1 : 0), GEAR.cmdDark);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, GEAR.gold, GEAR.cmdHi, GEAR.cmdDark, aim3d);
    }
    if (frontVisible) {
      for (let s = 0; s <= 4; s++) {
        const sxOff = Math.abs(aim3d.fwdX) >= 0.35 ? -aim3d.fwdX * 2 + aim3d.fwdX * s : -2 + s;
        setGear(map, chestX + sxOff, Math.round(chestY + s), s === 2 ? GEAR.gold : GEAR.cmdHi);
      }
    }
  }
  void frame;
  void sx;
  void sy;
}
