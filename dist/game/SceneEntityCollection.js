export class SceneEntityCollection {
    constructor() {
        this.items = [];
    }
    add(entity) {
        this.items.push(entity);
        return entity;
    }
    cleanupInactive(scene) {
        for (let i = this.items.length - 1; i >= 0; i -= 1) {
            const entity = this.items[i];
            if (entity.active) {
                continue;
            }
            entity.cleanup(scene);
            this.items.splice(i, 1);
        }
    }
    *activeItems() {
        for (const entity of this.items) {
            if (entity.active) {
                yield entity;
            }
        }
    }
    pop() {
        return this.items.pop();
    }
    shift() {
        return this.items.shift();
    }
    get length() {
        return this.items.length;
    }
    [Symbol.iterator]() {
        return this.items[Symbol.iterator]();
    }
}
export const createSceneEntity = (props, ...sceneObjects) => {
    return {
        ...props,
        active: true,
        cleanup(scene) {
            for (const sceneObject of sceneObjects) {
                scene.remove(sceneObject);
            }
        },
    };
};
