import * as THREE from "three";
import { MAX_CEILING_LIGHTS, MAX_PIT_CUTOUTS, TUNING } from "../config.js";
export class EnvironmentController {
    constructor(scene, outlineAttacher, materialFactory, assets) {
        this.scene = scene;
        this.outlineAttacher = outlineAttacher;
        this.materialFactory = materialFactory;
        this.assets = assets;
        this.floorSegments = [];
        this.wallSegments = [];
        this.ceilingLights = [];
        this.createSegments();
        this.createCeilingLights();
    }
    update(worldSpeed, dt, elapsedTime, shaderProgram, pits) {
        this.scrollSegments(this.floorSegments, worldSpeed * dt, this.assets.segmentLength);
        this.scrollSegments(this.wallSegments, worldSpeed * dt, this.assets.segmentLength);
        this.scrollCeilingLights(worldSpeed, dt);
        this.updateFloorShader(elapsedTime, shaderProgram, pits);
    }
    getCeilingLights() {
        return this.ceilingLights;
    }
    createSegments() {
        for (let i = 0; i < TUNING.world.segmentCount; i += 1) {
            const z = -i * this.assets.segmentLength;
            const floor = this.createFloorSegment(z);
            const leftWall = this.createLeftWallSegment(z);
            const rightWallTiled = this.createRightWallTiledSegment(z);
            const rightWallTop = this.createRightWallTopSegment(z);
            this.scene.add(floor, leftWall, rightWallTiled, rightWallTop);
            this.floorSegments.push(floor);
            this.wallSegments.push(leftWall, rightWallTiled, rightWallTop);
        }
    }
    createFloorSegment(z) {
        const floorGeometry = new THREE.BoxGeometry(this.assets.corridorHalfWidth * 2 + TUNING.world.floorExtraWidth, TUNING.world.floorThickness, this.assets.segmentLength);
        const uv = floorGeometry.getAttribute("uv");
        floorGeometry.setAttribute("uv2", uv.clone());
        const floor = new THREE.Mesh(floorGeometry, this.assets.floorMat);
        floor.position.set(0, TUNING.world.floorY, z);
        floor.receiveShadow = true;
        return floor;
    }
    createLeftWallSegment(z) {
        const leftWall = new THREE.Mesh(this.assets.wallGeometry, this.assets.wallMat);
        leftWall.receiveShadow = true;
        leftWall.castShadow = true;
        this.outlineAttacher(leftWall, this.assets.wallGeometry);
        leftWall.position.set(-this.assets.corridorHalfWidth - TUNING.world.wallOffset, TUNING.world.wallHeight * 0.5, z);
        return leftWall;
    }
    createRightWallTiledSegment(z) {
        const rightWallTiled = new THREE.Mesh(this.assets.rightWallTiledGeometry, this.assets.rightWallMat);
        rightWallTiled.receiveShadow = true;
        rightWallTiled.castShadow = true;
        this.outlineAttacher(rightWallTiled, this.assets.rightWallTiledGeometry);
        rightWallTiled.position.set(this.assets.corridorHalfWidth + TUNING.world.wallOffset, (TUNING.world.wallHeight * TUNING.world.rightWallTiledHeightRatio) * 0.5, z);
        return rightWallTiled;
    }
    createRightWallTopSegment(z) {
        const rightWallTop = new THREE.Mesh(this.assets.rightWallTopGeometry, this.assets.rightWallTopMat);
        rightWallTop.receiveShadow = true;
        rightWallTop.castShadow = true;
        this.outlineAttacher(rightWallTop, this.assets.rightWallTopGeometry);
        rightWallTop.position.set(this.assets.corridorHalfWidth + TUNING.world.wallOffset, TUNING.world.wallHeight * TUNING.world.rightWallTiledHeightRatio +
            (TUNING.world.wallHeight * (1 - TUNING.world.rightWallTiledHeightRatio)) * 0.5, z);
        return rightWallTop;
    }
    createCeilingLights() {
        for (let i = 0; i < TUNING.ceilingLight.count; i += 1) {
            this.ceilingLights.push(this.createCeilingLight(-i * TUNING.ceilingLight.spacing));
        }
    }
    createCeilingLight(z) {
        const stemWidth = TUNING.ceilingLight.stemRadius * 2;
        const fixtureWidth = TUNING.ceilingLight.width;
        const fixtureHeight = TUNING.ceilingLight.height;
        const fixtureDepth = TUNING.ceilingLight.length;
        const glowWidth = fixtureWidth * 0.95;
        const glowDepth = fixtureDepth * 0.95;
        const glowHeight = Math.max(0.02, fixtureHeight * 0.4);
        const ceilingAnchorY = TUNING.world.wallHeight;
        const stemY = ceilingAnchorY - TUNING.ceilingLight.dropY - TUNING.ceilingLight.stemHeight * 0.5;
        const fixtureY = stemY - TUNING.ceilingLight.stemHeight * 0.5 - fixtureHeight * 0.5;
        const glowY = fixtureY - fixtureHeight * 0.5 - glowHeight * 0.5 - 0.01;
        const lightY = fixtureY - fixtureHeight * 0.5 - 0.02;
        const stemGeometry = new THREE.BoxGeometry(stemWidth, TUNING.ceilingLight.stemHeight, stemWidth);
        const stem = new THREE.Mesh(stemGeometry, this.materialFactory({ color: 0x7f8ba3, roughness: 0.55, metalness: 0.4 }));
        this.outlineAttacher(stem, stemGeometry);
        stem.position.set(0, stemY, z);
        this.scene.add(stem);
        const fixtureGeometry = new THREE.BoxGeometry(fixtureWidth, fixtureHeight, fixtureDepth);
        const fixture = new THREE.Mesh(fixtureGeometry, this.materialFactory({ color: 0xc2cadb, roughness: 0.5, metalness: 0.3 }));
        this.outlineAttacher(fixture, fixtureGeometry);
        fixture.position.set(0, fixtureY, z);
        this.scene.add(fixture);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(glowWidth, glowHeight, glowDepth), new THREE.MeshBasicMaterial({ color: 0xb8f0ff, transparent: true, opacity: 0.9 }));
        glow.position.set(0, glowY, z);
        this.scene.add(glow);
        const light = new THREE.PointLight(0xb8f0ff, TUNING.ceilingLight.intensity, TUNING.ceilingLight.distance, TUNING.ceilingLight.decay);
        light.position.set(0, lightY, z);
        this.scene.add(light);
        return { stem, fixture, glow, light };
    }
    scrollSegments(segments, zDelta, resetDistance) {
        const farthest = segments.reduce((min, mesh) => Math.min(min, mesh.position.z), Number.POSITIVE_INFINITY);
        for (const segment of segments) {
            segment.position.z += zDelta;
            if (segment.position.z > resetDistance) {
                segment.position.z = farthest - resetDistance;
            }
        }
    }
    scrollCeilingLights(worldSpeed, dt) {
        const farthestCeiling = this.ceilingLights.reduce((min, item) => Math.min(min, item.fixture.position.z), Number.POSITIVE_INFINITY);
        for (const ceiling of this.ceilingLights) {
            ceiling.stem.position.z += worldSpeed * dt;
            ceiling.fixture.position.z += worldSpeed * dt;
            ceiling.glow.position.z += worldSpeed * dt;
            ceiling.light.position.z += worldSpeed * dt;
            if (ceiling.fixture.position.z > TUNING.ceilingLight.resetZ) {
                const resetZ = farthestCeiling - TUNING.ceilingLight.spacing;
                ceiling.stem.position.z = resetZ;
                ceiling.fixture.position.z = resetZ;
                ceiling.glow.position.z = resetZ;
                ceiling.light.position.z = resetZ;
            }
        }
    }
    updateFloorShader(elapsedTime, shaderProgram, pits) {
        if (!shaderProgram) {
            return;
        }
        const pitXArray = shaderProgram.uniforms.uPitX.value;
        const pitZArray = shaderProgram.uniforms.uPitZ.value;
        const pitHalfWidthArray = shaderProgram.uniforms.uPitHalfWidth.value;
        const pitHalfDepthArray = shaderProgram.uniforms.uPitHalfDepth.value;
        let pitIndex = 0;
        for (const pit of pits) {
            if (!pit.active || pitIndex >= MAX_PIT_CUTOUTS) {
                continue;
            }
            pitXArray[pitIndex] = pit.root.position.x;
            pitZArray[pitIndex] = pit.root.position.z;
            pitHalfWidthArray[pitIndex] = pit.width * 0.5;
            pitHalfDepthArray[pitIndex] = pit.depth * 0.5;
            pitIndex += 1;
        }
        shaderProgram.uniforms.uPitCount.value = pitIndex;
        if (!("uRunnerTime" in shaderProgram.uniforms)) {
            return;
        }
        shaderProgram.uniforms.uRunnerTime.value = elapsedTime;
        const activeLightCount = Math.min(this.ceilingLights.length, MAX_CEILING_LIGHTS);
        shaderProgram.uniforms.uCeilingLightCount.value = activeLightCount;
        const zArray = shaderProgram.uniforms.uCeilingLightZ.value;
        for (let i = 0; i < activeLightCount; i += 1) {
            zArray[i] = this.ceilingLights[i].light.position.z;
        }
    }
}
