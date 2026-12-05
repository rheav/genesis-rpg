import { buildRegionDecor } from './decor.js';
import { buildCampfires } from './campfires.js';
import { addStashAndShrine, makePoisonPools, addRegionFxProps, makeDungeonEntrances, addDungeonPortalProps } from './landmarks.js';
import { makeOverworldChests } from './chests.js';
import { makeNpcIdlePose, makeNpcs } from './npcs.js';
import { makeCampSpawns, makeOverworldDestructibles } from './encounters.js';

export function buildOverworldContent() {
  const props = [];
  const colliders = [];

  buildRegionDecor(props, colliders);

  const campfires = buildCampfires(props, colliders);

  const { stashChest, bossShrine } = addStashAndShrine(props, colliders);

  const poisonPools = makePoisonPools();

  addRegionFxProps(props, colliders);

  const dungeonEntrances = makeDungeonEntrances();

  const chests = makeOverworldChests();

  const npcs = makeNpcs();

  const campSpawns = makeCampSpawns();

  const destructibles = makeOverworldDestructibles();

  addDungeonPortalProps(props, dungeonEntrances);

  // Sort props ascending by wz for clean painter order
  props.sort((a, b) => a.wz - b.wz);

  return {
    props,
    colliders,
    campfires,
    npcs,
    makeNpcIdlePose,
    stashChest,
    bossShrine,
    poisonPools,
    dungeonEntrances,
    chests,
    campSpawns,
    destructibles,
  };
}
