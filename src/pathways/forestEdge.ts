import { ENVIRONMENT_VARIANTS, TREE_SPAWN_POOL, environmentVariant } from '../data/environment';
import type { ObstaclePlacement } from '../world/meadowLayout';
import { seededRandom } from '../world/random';
import { PATH_ROOM } from './roomDimensions';

export const PATH_EDGE = {
  treeStepMin: 145, treeStepMax: 205, treeOffsetMin: 8, treeOffsetMax: 20,
  brushStepMin: 30, brushStepMax: 46, brushHeightMin: 24, brushHeightMax: 34,
} as const;

export interface EdgeSegment {
  x: number; y: number; dx: number; dy: number; length: number;
  /** Normal pointing into the inaccessible forest. */
  nx: number; ny: number;
  trees: boolean;
}
export interface EdgeBrush { x: number; y: number; height: number }
export interface EdgeRoot { points: { x: number; y: number }[]; nx: number; ny: number }
export interface ForestEdge { trees: ObstaclePlacement[]; brushes: EdgeBrush[]; roots: EdgeRoot[] }

/** The same rectangle as collision, plus the sides of the open north passage. */
export function forestEdgeSegments(index: 0 | 1): EdgeSegment[] {
  const c = PATH_ROOM.clearing, g = PATH_ROOM.gate;
  const segments: EdgeSegment[] = [
    { x: c.x, y: c.y, dx: 0, dy: 1, length: c.height, nx: -1, ny: 0, trees: true },
    { x: c.x + c.width, y: c.y, dx: 0, dy: 1, length: c.height, nx: 1, ny: 0, trees: true },
    // Low undergrowth marks the south edge without putting a canopy over the player.
    { x: c.x, y: c.y + c.height, dx: 1, dy: 0, length: c.width, nx: 0, ny: 1, trees: false },
  ];
  const top = (x: number, length: number) => segments.push({ x, y: c.y, dx: 1, dy: 0, length, nx: 0, ny: -1, trees: true });
  if (index === 0) {
    top(c.x, g.x - c.x); top(g.x + g.width, c.x + c.width - g.x - g.width);
    segments.push(
      { x: g.x, y: 0, dx: 0, dy: 1, length: c.y, nx: -1, ny: 0, trees: false },
      { x: g.x + g.width, y: 0, dx: 0, dy: 1, length: c.y, nx: 1, ny: 0, trees: false },
    );
  } else top(c.x, c.width);
  return segments;
}

/** Independent seed stream: clearing limits and existing forest keep their meaning. */
export function generateForestEdge(seed: number, index: 0 | 1): ForestEdge {
  const random = seededRandom(seed ^ Math.imul(index + 1, 0x4f1bc1));
  const between = (min: number, max: number) => min + random() * (max - min);
  const variants = ENVIRONMENT_VARIANTS.tree.map((art, i) => TREE_SPAWN_POOL.includes(art.id) ? i : -1).filter(i => i >= 0);
  const result: ForestEdge = { trees: [], brushes: [], roots: [] };
  for (const edge of forestEdgeSegments(index)) {
    const point = (along: number, out: number) => ({ x: edge.x + edge.dx * along + edge.nx * out,
      y: edge.y + edge.dy * along + edge.ny * out });
    if (edge.trees) {
      for (let t = between(65, 95); t < edge.length - 65; t += between(PATH_EDGE.treeStepMin, PATH_EDGE.treeStepMax)) {
        const variant = variants[Math.floor(random() * variants.length)], art = environmentVariant('tree', variant);
        const p = point(t, between(PATH_EDGE.treeOffsetMin, PATH_EDGE.treeOffsetMax));
        // Full crowns must stay outside the north passage, not just their trunks.
        if (index === 0 && p.y < PATH_ROOM.clearing.y + 40 &&
          p.x - art.anchorX * art.scale < PATH_ROOM.gate.x + PATH_ROOM.gate.width + 12 &&
          p.x + (art.width - art.anchorX) * art.scale > PATH_ROOM.gate.x - 12) continue;
        if (!result.trees.some(other => ((p.x - other.x) / 88) ** 2 + ((p.y - other.y) / 85) ** 2 < 1))
          result.trees.push({ kind: 'tree', variant, ...p });
      }
    }
    // Overlapping small plants and branched roots close otherwise tempting gaps.
    for (let t = 6; t < edge.length; t += between(PATH_EDGE.brushStepMin, PATH_EDGE.brushStepMax)) {
      const height = between(PATH_EDGE.brushHeightMin, PATH_EDGE.brushHeightMax), width = height * 102 / 75;
      const offset = between(2, 18);
      const p = point(t, edge.nx ? width / 2 + offset : edge.ny > 0 ? height + offset : offset);
      // Trim endpoints so foliage cannot protrude across the open north passage.
      if (index === 0 && p.x + width / 2 > PATH_ROOM.gate.x && p.x - width / 2 < PATH_ROOM.gate.x + PATH_ROOM.gate.width &&
        p.y - height < PATH_ROOM.clearing.y + 2) continue;
      result.brushes.push({ ...p, height });
      if (random() < .2) {
        const extra = point(t, edge.nx ? width / 2 + offset + 18 : edge.ny > 0 ? height + offset + 18 : offset + 18);
        result.brushes.push({ ...extra, height: height * between(.8, 1) });
      }
    }
    // Short exposed root clusters, not a continuous straight fence around the room.
    for (let t = 12; t < edge.length - 44; t += between(52, 88)) {
      result.roots.push({ nx: edge.nx, ny: edge.ny, points: [point(t, between(5, 17)),
        point(t + between(12, 20), between(6, 22)), point(t + between(27, 36), between(8, 24))] });
    }
  }
  return result;
}
