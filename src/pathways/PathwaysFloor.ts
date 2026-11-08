import Phaser from 'phaser';
import { forestFloorSamples } from '../rendering/forestFloor';
import { GrassForeground } from '../rendering/GrassForeground';
import { FOREST_FLOOR, generateForestFloor } from '../world/forestFloor';
import type { Rect } from '../world/geometry';

/** A single quilted surface extending beyond the camera, with no wrapped tile edge. */
export class PathwaysFloor {
  private image?: Phaser.GameObjects.Image;
  private grass?: GrassForeground;
  private bounds?: Rect;
  private readonly key = 'pathways-floor';

  constructor(private scene: Phaser.Scene, private seed: number) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  cover(view: Rect) {
    const old = this.bounds;
    if (old && view.x >= old.x && view.y >= old.y &&
      view.x + view.width <= old.x + old.width && view.y + view.height <= old.y + old.height) return;
    const scale = FOREST_FLOOR.pixelScale, padding = 100;
    const x = Math.floor(Math.min(view.x - padding, old?.x ?? Infinity) / scale) * scale;
    const y = Math.floor(Math.min(view.y - padding, old?.y ?? Infinity) / scale) * scale;
    const right = Math.max(view.x + view.width + padding, old ? old.x + old.width : -Infinity);
    const bottom = Math.max(view.y + view.height + padding, old ? old.y + old.height : -Infinity);
    const raster = generateForestFloor(forestFloorSamples(this.scene), Math.ceil((right - x) / scale),
      Math.ceil((bottom - y) / scale), this.seed);

    this.grass?.destroy(); this.image?.destroy();
    if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key);
    const texture = this.scene.textures.createCanvas(this.key, raster.width, raster.height)!;
    const image = texture.context.createImageData(raster.width, raster.height);
    image.data.set(raster.pixels); texture.context.putImageData(image, 0, 0);
    texture.refresh().setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.bounds = { x, y, width: raster.width * scale, height: raster.height * scale };
    this.image = this.scene.add.image(x, y, texture).setOrigin(0).setScale(scale)
      .setDepth(-1000).setName('pathways-floor').setData('worldBounds', this.bounds);
    this.grass = new GrassForeground(this.scene, raster, { x, y });
  }

  update(footX: number, footY: number, depth: number) {
    this.grass?.update(footX, footY, depth);
  }

  destroy() {
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.grass?.destroy(); this.grass = undefined;
    this.image?.destroy(); this.image = undefined;
    if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key);
  }
}
