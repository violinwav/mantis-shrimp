// Shared helpers for the part builders.
export const SIDES = ['R', 'L'];

/**
 * Create a segment of a paired appendage. The first segment of a left limb is
 * hosted in its parent's mirror group; later segments inherit the mirroring.
 */
export function limbSeg(rig, side, parent, def) {
  const first = parent.side !== side;
  return rig.seg({
    ...def,
    id: `${def.id}.${side}`,
    key: def.key ?? def.id,
    side,
    parent,
    attach: first ? rig.sideHost(parent, side) : undefined,
  });
}

export const sideName = (side) => (side === 'L' ? 'Left' : side === 'R' ? 'Right' : '');
