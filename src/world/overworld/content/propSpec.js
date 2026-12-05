export function createPropSpec(id, spriteId, wx, wz, opts = {}) {
  return {
    id,
    kind: opts.kind || 'sprite',
    spriteId,
    wx,
    wz,
    wy: 0,
    scale: opts.scale,
    anchor: opts.anchor || 'bottomCenter',
    flipX: Boolean(opts.flipX),
    frameIdx: opts.frameIdx || 0,
    frameCount: opts.frameCount || 1,
    fps: opts.fps || 0,
    phase: opts.phase || 0,
    radius: opts.radius || 0,
    shadowRx: opts.shadowRx ?? 14,
    shadowRy: opts.shadowRy ?? 5,
    homeWx: wx,
    homeWz: wz,
    wanderTimer: opts.wanderTimer || 0,
  };
}
