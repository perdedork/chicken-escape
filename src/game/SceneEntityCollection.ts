import * as THREE from "three";

import type { SceneEntity } from "../types.js";

export class SceneEntityCollection<T extends SceneEntity> implements Iterable<T> {
  private readonly items: T[] = [];

  add(entity: T): T {
    this.items.push(entity);
    return entity;
  }

  cleanupInactive(scene: THREE.Scene): void {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const entity = this.items[i];
      if (entity.active) {
        continue;
      }

      entity.cleanup(scene);
      this.items.splice(i, 1);
    }
  }

  *activeItems(): IterableIterator<T> {
    for (const entity of this.items) {
      if (entity.active) {
        yield entity;
      }
    }
  }

  pop(): T | undefined {
    return this.items.pop();
  }

  shift(): T | undefined {
    return this.items.shift();
  }

  get length(): number {
    return this.items.length;
  }

  [Symbol.iterator](): IterableIterator<T> {
    return this.items[Symbol.iterator]();
  }
}

export const createSceneEntity = <T extends object>(
  props: T,
  ...sceneObjects: THREE.Object3D[]
): T & SceneEntity => {
  return {
    ...props,
    active: true,
    cleanup(scene: THREE.Scene) {
      for (const sceneObject of sceneObjects) {
        scene.remove(sceneObject);
      }
    },
  };
};
