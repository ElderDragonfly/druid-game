import Phaser from 'phaser';
import { PixelArt } from '../rendering/pixelArt';
import type { ForestEdge as EdgeLayout } from './forestEdge';

/** Cheap prototype dressing reuses the accepted foliage, with thin exposed roots. */
export function drawForestEdge(scene: Phaser.Scene, edge: EdgeLayout) {
  const roots = scene.add.graphics().setScale(2).setDepth(-.5).setName('forest-edge-roots');
  const pixels = new PixelArt(roots);
  for (const { points, nx, ny } of edge.roots) for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    pixels.line(0x332b26, a.x / 2, a.y / 2, b.x / 2, b.y / 2, 2);
    pixels.line(0x604631, a.x / 2, a.y / 2, b.x / 2, b.y / 2, 1);
    if (i % 2 === 0) {
      const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
      pixels.line(0x503c2d, b.x / 2, b.y / 2,
        (b.x + nx * 15 - dx / n * 9) / 2, (b.y + ny * 15 - dy / n * 9) / 2, 1);
    }
  }
  for (const [i, brush] of edge.brushes.entries()) {
    scene.add.image(brush.x, brush.y, 'forest-bush-foliage', 'bush-2')
      .setOrigin(.5, 1).setScale(brush.height / 75).setDepth(brush.y)
      .setName(`forest-edge-brush-${i}`);
  }
}
