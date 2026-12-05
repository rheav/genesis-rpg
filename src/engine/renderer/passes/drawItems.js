import { STAND } from '../../../../vendor/pixelfx/src/core/index.js';
import { ORGANIC_HERO_IDS } from '../../organicSprites.js';
import { ENRAGE_RIM, HP_FILL, HP_HI, NPC_PALETTES } from '../palette.js';
import { addGlow } from '../pixel.js';
import { drawMonsterBars, drawTinyBar, shouldDrawMonsterBar } from '../overlays.js';
import { drawFxEntry, drawFxGroup } from '../fxEntry.js';
import { drawSpriteEntity } from '../sprites.js';
import { drawSprintTrail } from '../groundMarks.js';
import { drawEventBeaconColumn, drawNpcBadge, drawSpecialPickup } from '../interactables.js';
import { drawBossRushShrine, drawDestructible, drawPillar, drawStashOverlay } from '../worldObjects.js';
import { drawCompanion } from '../companion.js';
import { blitPosed } from '../posedSprite.js';

export function drawSortedItems(fc, state, L) {
  const { frame, clock, camera, shakeX, shakeY, drawList } = fc;
  const { player } = L;
  // 4. Render sorted items: fx back -> sprite/body/pillar/target/destructible -> fx front -> HP/Posture bars
  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    const d = item.data;

    if (item.type === 'prop') {
      drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'back');
      drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'sceneProp') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const isStash = d.kind === 'stash' || d.id === 'bh_stash';
      const isShrine = d.kind === 'boss_shrine' || d.id === 'sc_boss_rush' || d.id === 'bh_boss_shrine' || d.id === 'boss_shrine';
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      if (isStash) {
        drawSpriteEntity(frame, d, sx, sy, clock, 'dungeon_chest_treasure');
        drawStashOverlay(frame, d, sx, sy, clock);
      } else if (isShrine) {
        if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
        drawBossRushShrine(frame, d, sx, sy, clock);
      } else if (d.spriteId) {
        drawSpriteEntity(frame, d, sx, sy, clock);
      }
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'pillar') {
      const pos = camera.worldToScreen(d.wx, d.wz, 0);
      if (d.spriteId) {
        drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
      } else {
        drawPillar(frame, d, pos.sx + shakeX, pos.sy + shakeY);
      }
    } else if (item.type === 'door') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_door_closed');
      if (d.fx) {
        drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
    } else if (item.type === 'chest' || item.type === 'stash') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const isStash = item.type === 'stash' || d.kind === 'stash' || d.id === 'bh_stash';
      const defId = isStash
        ? 'dungeon_chest_treasure'
        : d.mimic
          ? 'dungeon_chest_mimic'
          : d.empty
            ? 'dungeon_chest_empty'
            : 'dungeon_chest_treasure';
      drawSpriteEntity(frame, d, sx, sy, clock, defId);
      if (isStash) drawStashOverlay(frame, d, sx, sy, clock);
      if (d.fx) {
        drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
    } else if (item.type === 'bossShrine') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
      drawBossRushShrine(frame, d, sx, sy, clock);
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'lever') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_lever');
    } else if (item.type === 'destructible') {
      const pos = camera.worldToScreen(d.wx, d.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (d.spriteId) {
        drawSpriteEntity(frame, d, sx, sy, clock);
        if (d.hp > 0 && d.maxHp > 0 && d.hp < d.maxHp) {
          drawTinyBar(frame, sx, sy - 25, d.hp, d.maxHp, HP_FILL, HP_HI);
        }
      } else {
        drawDestructible(frame, d, sx, sy, clock);
      }
    } else if (item.type === 'pickup') {
      const wy = d.wy || 0;
      const bob = (d.spriteId || d.kind === 'gear' || d.kind === 'core') && wy <= 0.5
        ? Math.round(Math.sin(clock * 5 + (d.wx || 0) * 0.2) * 1.5)
        : 0;
      const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY + bob;
      const hasBase = Boolean(d.fx || d.spriteId);
      if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
      if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
      if (d.kind === 'gear' || d.kind === 'core') drawSpecialPickup(frame, d, sx, sy, clock, hasBase);
      if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'portal' || item.type === 'worldFx') {
      const wy = d.wy ?? 0;
      const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
      drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
      if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
      drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'eventBeacon') {
      const pos = camera.worldToScreen(d.wx, d.wz, 0);
      drawEventBeaconColumn(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
    } else if (item.type === 'companion') {
      const hover = Math.sin(clock * 4.5 + (d.wx || 0) * 0.05) * 2.5;
      const wy = (d.wy ?? 16) + hover;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const fxList = d.fxList || [];
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      }
      drawCompanion(frame, d, player, sx, sy, clock);
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
    } else if (item.type === 'npc') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const role =
        d.role ||
        (d.id?.includes('blacksmith') ? 'blacksmith' : d.id?.includes('alchemist') ? 'alchemist' : 'commander');
      const attach = d.attachment || `npc_${role}`;
      const pal = d.paletteMap || NPC_PALETTES[role] || NPC_PALETTES.commander;
      const npcPose = d.pose || { ...STAND, dy: Math.sin(clock * 2.4 + (d.wx || 0) * 0.05) * 0.6 };

      blitPosed(frame, npcPose, sx, sy, {
        face: d.face ?? 1,
        yaw: d.yaw,
        paletteMap: pal,
        attachment: attach,
        clock,
      });

      const near = state.nearbyInteractable;
      const isNearNpc = Boolean(
        near && (near === d || near.ref === d || (near.npcId && near.npcId === d.id))
      );
      drawNpcBadge(frame, d, sx, sy, clock, isNearNpc);
    } else if (item.type === 'player') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const fxList = d.fxList || [];

      if (d.sprinting) {
        drawSprintTrail(frame, d, camera, shakeX, shakeY, clock);
      }

      drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      }

      if (Array.isArray(d.ghosts) && d.ghosts.length > 0) {
        for (let gIdx = 0; gIdx < d.ghosts.length; gIdx++) {
          const g = d.ghosts[gIdx];
          if (!g?.pose) continue;
          let gsx = sx;
          let gsy = sy;
          if (g.wx !== undefined) {
            const gPos = camera.worldToScreen(g.wx, g.wz ?? d.wz, g.wy ?? wy);
            gsx = gPos.sx + shakeX;
            gsy = gPos.sy + shakeY;
          }
          blitPosed(frame, g.pose, gsx, gsy, {
            heroId: d.id || d.attachment,
            attachment: d.attachment,
            visualStyle: g.visualStyle ?? d.visualStyle,
            animMode: g.animMode ?? d.animMode ?? 'attack',
            weaponStance: g.weaponStance ?? d.weaponStance,
            face: g.face ?? d.face,
            yaw: g.yaw ?? d.yaw,
            ghost: true,
            ghostAlpha: g.alpha ?? 0.45,
            ghostColor: g.tint ?? g.color,
            clock,
          });
        }
      }

      if (d.pose || ORGANIC_HERO_IDS.has(d.id || d.attachment)) {
        blitPosed(frame, d.pose, sx, sy, {
          heroId: d.id || d.attachment,
          visualStyle: d.visualStyle,
          animMode: d.animMode,
          rarity: d.rarity,
          face: d.face,
          yaw: d.yaw,
          paletteMap: d.paletteMap,
          skin: d.skin,
          skinAlpha: d.skinAlpha,
          alpha: d.alpha,
          attachment: d.attachment,
          weaponStance: d.weaponStance,
          defending: d.defending,
          gearVisuals: d.gearVisuals,
          clock,
        });
      } else if (d.spriteId) {
        drawSpriteEntity(frame, d, sx, sy, clock);
      }

      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
      drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
    } else if (item.type === 'monster') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      const fxList = d.fxList || [];

      drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      }

      if (d.targetObj) {
        d.targetObj.draw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
      } else if (d.pose) {
        blitPosed(frame, d.pose, sx, sy, {
          face: d.face,
          yaw: d.yaw,
          paletteMap: d.paletteMap,
          skin: d.skin,
          skinAlpha: d.skinAlpha,
          alpha: d.alpha,
          attachment: d.weaponType,
          weaponStance: d.weaponStance,
          defending: d.defending,
          enraged: Boolean(d.enraged),
          clock,
        });
      } else if (d.spriteId) {
        drawSpriteEntity(frame, d, sx, sy, clock);
        if (d.enraged) addGlow(frame, sx, sy - 20, 22, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
      } else if (d.enraged) {
        addGlow(frame, sx, sy - 22, 24, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
      }

      if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
      drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');

      if (d.targetObj) {
        d.targetObj.drawStraw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
      }

      if (shouldDrawMonsterBar(d, player)) {
        drawMonsterBars(frame, sx, sy, d, clock);
      }
    } else if (item.type === 'projectile') {
      const wy = d.wy || 0;
      const pos = camera.worldToScreen(d.wx, d.wz, wy);
      const fxList = d.fxList || [];
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
      }
      if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
      for (let k = 0; k < fxList.length; k++) {
        drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      }
    }
  }
}
