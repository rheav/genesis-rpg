const fs=require('fs');
const refs={};
for(const line of fs.readFileSync('refs.txt','utf8').trim().split('\n')){const [m,n]=line.split('\t');(refs[m]??=new Set()).add(n);}
const core='createFx poseAt Target STAND READY PAL clamp';
const P={
 ids:{decl:'nextMonsterId nextDestructibleId nextPickupId nextFxSeed mSeed',imp:''},
 steering:{decl:'YAW_STEP steerMonsterYawToAngle steerMonsterYaw makeAnglePair findChaseTarget stepChaseWithSlide',imp:'clampPosSafe normalizeYaw snapYaw turnTowardYaw Z_SCALE'},
 poses:{decl:'computeEnemyIdlePose computeEnemyWalkPose',imp:'READY STAND'},
 statuses:{decl:'getActiveStatusList updateMonsterStatuses',imp:'VOID_PAL applyDamageToMonster PAL'},
 bossPalettes:{decl:'BOSS_PALETTES',imp:'createPaletteMap'},
 critters:{decl:'makeDummy makeSkull makeSlime makeGhost',imp:'Target createFx flyingSkullMod slimeMod ghostMod PALETTE_MAPS getActiveStatusList mSeed nextMonsterId'},
 humanoids:{decl:'makeSkeleton makeCultist makeArcher makeSummoner',imp:'computeEnemyIdlePose PALETTE_MAPS getActiveStatusList nextMonsterId'},
 bosses:{decl:'makeMimic makeBoss',imp:'computeEnemyIdlePose BOSS_PALETTES getActiveStatusList nextMonsterId'},
 elites:{decl:'ELITE_AFFIXES ELITE_TITLES getEnemyActorDesc attachSingleEliteAffix applyEliteAffix applyTormentScaling',imp:'PAL createFx rageMod statusFrozenMod burningMod divineShieldMod hasteMod buildActorFromPose buildBoxActor mSeed'},
 pickups:{decl:'getMaterialPalette resolveMonsterMaterialDrop createPickupEntry',imp:'PAL createFx heartPickupMod crystalShardMod coinSpinMod gemSpinMod powerStarMod xpOrbMod collectBurstMod FARM_MATERIALS RARITY_META addFarmMaterial advanceQuests giveItemToPlayer rollLootItem grantPlayerXp clampPosSafe emitSfx spawnFloatingText spawnWorldFx mSeed nextPickupId'},
 attacks:{decl:'dealMonsterDamage executeSkeletonCleave executeArcherShot executeSummonerSpell executeSlimeSplat executeCultistSpell',imp:'PAL createFx hitSparkMod smallExplosionMod heavyCleaveMod arrowMod summonRiseMod poofMod fireballMod acidSplashMod darkExplosionMod clampPosSafe emitSfx getZScale snapYaw spawnFloatingText spawnWorldFx Z_SCALE makeAnglePair mSeed makeSkeleton makeSkull'},
 bossPatterns:{decl:'spawnBossProjectile executeBossPattern',imp:'PAL createFx fireballMod smallExplosionMod heavyCleaveMod meteorMod flamePillarMod lightningStrikeMod clampPosSafe emitSfx getZScale snapYaw spawnWorldFx Z_SCALE makeAnglePair mSeed'},
 monsterAI_A:{decl:'updateMonsterAI',imp:'READY clamp clampPosSafe emitSfx Z_SCALE steerMonsterYaw steerMonsterYawToAngle findChaseTarget stepChaseWithSlide dealMonsterDamage executeSkeletonCleave executeArcherShot executeSummonerSpell executeSlimeSplat executeCultistSpell executeBossPattern'},
 monsterAI_C:{decl:'updateMonsterAI',imp:'READY clamp clampPosSafe emitSfx Z_SCALE steerMonsterYaw steerMonsterYawToAngle dealMonsterDamage executeSkeletonCleave executeArcherShot executeSummonerSpell executeSlimeSplat executeCultistSpell executeBossPattern'},
 behaviours:{decl:'',imp:'findChaseTarget steerMonsterYaw stepChaseWithSlide clampPosSafe'},
 waveDirector:{decl:'BIOME_CYCLE getBiomeForWave chooseClearSpawn',imp:'PAL createFx darkExplosionMod poofMod portalMod clampPosSafe emitSfx spawnWorldFx BIOMES makeDummy makeSkull makeSlime makeGhost makeSkeleton makeCultist makeArcher makeSummoner makeMimic makeBoss applyEliteAffix applyTormentScaling mSeed nextDestructibleId'},
 sceneSpawns:{decl:'',imp:'PAL createFx poofMod portalMod darkExplosionMod hitSparkMod clampPosSafe emitSfx spawnWorldFx makeDummy makeSkull makeSlime makeGhost makeSkeleton makeCultist makeArcher makeSummoner makeMimic makeBoss applyEliteAffix applyTormentScaling mSeed'},
 destructibles:{decl:'',imp:'PAL hitSparkMod barrelExplosionMod poofMod applyDamageToMonster emitSfx spawnWorldFx'},
 projectiles:{decl:'',imp:'PAL smallExplosionMod getWorldBounds resolveIncomingProjectileOnPlayer spawnWorldFx'},
 monsterDeath:{decl:'',imp:'PAL darkExplosionMod smallExplosionMod chestOpenMod acidSplashMod poofMod VOID_PAL applyDamageToMonster emitSfx spawnFloatingText spawnWorldFx resolveMonsterMaterialDrop advanceQuests'},
 monsterTick:{decl:'',imp:'PAL STAND createFx poseAt smallExplosionMod cursedMod HURT_POSE_TRACK buildActorFromPose clampPosSafe emitSfx snapYaw spawnFloatingText spawnWorldFx computeEnemyIdlePose computeEnemyWalkPose mSeed updateMonsterStatuses updateMonsterAI'},
 cmm:{decl:'createMonsterManager',imp:'getZScale'},
};
for(const [m,{decl,imp}] of Object.entries(P)){
  const allowed=new Set((decl+' '+imp).split(/\s+/).filter(Boolean));
  const need=refs[m]||new Set();
  const missing=[...need].filter(x=>!allowed.has(x));
  const unused=imp.split(/\s+/).filter(Boolean).filter(x=>!need.has(x));
  console.log(m.padEnd(14),'MISSING:',missing.join(' ')||'-','| UNUSED:',unused.join(' ')||'-');
}
