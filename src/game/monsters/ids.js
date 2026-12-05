// Shared module counters (monster, destructible, pickup) and FX seed. ES imports are read-only, so writers go through functions.
let nextMonsterId = 1;
let nextDestructibleId = 1;
let nextPickupId = 1;
let nextFxSeed = 300;
export const mSeed = () => (nextFxSeed = (nextFxSeed + 13) % 99991);
export const takeMonsterId = () => nextMonsterId++;
export const takeDestructibleId = () => nextDestructibleId++;
export const takePickupId = () => nextPickupId++;
