import { ENVIRONMENT_VARIANTS, TREE_SPAWN_POOL, environmentVariant } from '../data/environment';
import { seededRandom } from '../world/random';
import { overlaps, type Rect } from '../world/geometry';
import type { ObstaclePlacement } from '../world/meadowLayout';
import { PATH_ROOM } from './roomDimensions';
import { generateForestEdge } from './forestEdge';
export { PATH_ROOM } from './roomDimensions';

export const PATH_FOREST = { cellSize: 118, occupancy: .96, spacingX: 88, spacingY: 85 } as const;

export function pathTreeVisualRect(tree: ObstaclePlacement): Rect {
  const art = environmentVariant(tree.kind, tree.variant);
  return { x: tree.x - art.anchorX * art.scale, y: tree.y - art.anchorY * art.scale,
    width: art.width * art.scale, height: art.height * art.scale };
}

/** Stable irregular planting across the whole forest, including off-screen crowns.
 * Neighbour priorities prevent clumps without introducing evenly spaced rows.
 * Expanding the view adds trees without changing existing world positions.
 */
export function generatePathForest(seed: number, index: 0 | 1,
  view: Rect = { x: 0, y: 0, width: PATH_ROOM.width, height: PATH_ROOM.height }): ObstaclePlacement[] {
  const { cellSize, occupancy, spacingX, spacingY } = PATH_FOREST;
  const edgeTrees = generateForestEdge(seed, index).trees;
  const variants = ENVIRONMENT_VARIANTS.tree.map((art, i) => TREE_SPAWN_POOL.includes(art.id) ? i : -1).filter(i => i >= 0);
  const c = PATH_ROOM.clearing;
  const clearing = { x: c.x - 45, y: c.y - 20, width: c.width + 90, height: c.height + 210 };
  const interior = { x: c.x + 50, y: c.y + 20, width: c.width - 100, height: c.height - 60 };
  const cache = new Map<string, { tree: ObstaclePlacement; priority: number } | null>();
  const candidate = (cx: number, cy: number) => {
    const id = `${cx}:${cy}`;
    if (cache.has(id)) return cache.get(id)!;
    const random = seededRandom(seed ^ Math.imul(index + 1, 0x3ad12b) ^ Math.imul(cx, 0x45d9f3b) ^ Math.imul(cy, 0x27d4eb2d));
    let result = null;
    if (random() < occupancy) {
      const tree: ObstaclePlacement = { kind: 'tree', x: (cx + random()) * cellSize,
        y: (cy + random()) * cellSize, variant: variants[Math.floor(random() * variants.length)] };
      const priority = random(), visual = pathTreeVisualRect(tree);
      const inside = tree.x > clearing.x && tree.x < clearing.x + clearing.width &&
        tree.y > clearing.y && tree.y < clearing.y + clearing.height;
      const inGate = index === 0 && visual.y < c.y + 30 &&
        visual.x < PATH_ROOM.gate.x + PATH_ROOM.gate.width + 12 && visual.x + visual.width > PATH_ROOM.gate.x - 12;
      const nearEdgeTree = edgeTrees.some(other => ((tree.x - other.x) / spacingX) ** 2 + ((tree.y - other.y) / spacingY) ** 2 < 1);
      if (!inside && !overlaps(visual, interior) && !inGate && !nearEdgeTree) result = { tree, priority };
    }
    cache.set(id, result);
    return result;
  };
  const trees: ObstaclePlacement[] = edgeTrees.filter(tree => overlaps(pathTreeVisualRect(tree), view));
  // Include trunks below/alongside the view when their crowns are still visible.
  for (let cy = Math.floor((view.y - 40) / cellSize); cy <= Math.ceil((view.y + view.height + 300) / cellSize); cy++) {
    for (let cx = Math.floor((view.x - 180) / cellSize); cx <= Math.ceil((view.x + view.width + 180) / cellSize); cx++) {
      const current = candidate(cx, cy);
      if (!current || !overlaps(pathTreeVisualRect(current.tree), view)) continue;
      let accepted = true;
      for (let dy = -1; dy <= 1 && accepted; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const other = candidate(cx + dx, cy + dy);
        if (!other || other.priority > current.priority || (other.priority === current.priority && (dy > 0 || (!dy && dx > 0)))) continue;
        if (((current.tree.x - other.tree.x) / spacingX) ** 2 + ((current.tree.y - other.tree.y) / spacingY) ** 2 < 1) {
          accepted = false; break;
        }
      }
      if (accepted) trees.push(current.tree);
    }
  }
  return trees;
}

export interface PathRoomLayout {
  seed: number;
  index: 0 | 1;
  spawn: { x: number; y: number };
  trees: ObstaclePlacement[];
  walls: Rect[];
}

/** Two bounded clearings, with one north exit in the first only. */
export function generatePathRoom(seed: number, index: 0 | 1): PathRoomLayout {
  const trees = generatePathForest(seed, index);

  const c = PATH_ROOM.clearing, gate = PATH_ROOM.gate;
  const walls: Rect[] = [
    { x: 0, y: 0, width: c.x, height: PATH_ROOM.height },
    { x: c.x + c.width, y: 0, width: PATH_ROOM.width - c.x - c.width, height: PATH_ROOM.height },
    { x: c.x, y: c.y + c.height, width: c.width, height: PATH_ROOM.height - c.y - c.height },
  ];
  if (index === 0) walls.push(
    { x: c.x, y: 0, width: gate.x - c.x, height: c.y },
    { x: gate.x + gate.width, y: 0, width: c.x + c.width - gate.x - gate.width, height: c.y },
  );
  else walls.push({ x: c.x, y: 0, width: c.width, height: c.y });

  return { seed: seed >>> 0, index, spawn: { x: 800, y: index === 0 ? 610 : 740 }, trees, walls };
}
