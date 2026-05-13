import * as THREE from "three";
import { TUNING } from "../config.js";
export class PlayerRig {
    constructor(scene, playerState, materialFactory, outlineAttacher) {
        this.group = new THREE.Group();
        this.bodyRoot = new THREE.Group();
        this.leftWing = new THREE.Group();
        this.rightWing = new THREE.Group();
        this.leftLeg = new THREE.Group();
        this.rightLeg = new THREE.Group();
        this.head = new THREE.Group();
        this.flashMaterials = [];
        this.hitFlashTimer = 0;
        scene.add(this.group);
        this.group.add(this.bodyRoot);
        const featherMaterial = materialFactory({ color: 0xf6f1db, emissive: 0x4d4432, emissiveIntensity: 0.18 });
        const wingMaterial = materialFactory({ color: 0xf0ead4, emissive: 0x403a2f, emissiveIntensity: 0.16 });
        const beakMaterial = materialFactory({ color: 0xf1a52c, emissive: 0x6f4310, emissiveIntensity: 0.22 });
        const combMaterial = materialFactory({ color: 0xd74c45, emissive: 0x5e1a18, emissiveIntensity: 0.28 });
        const legMaterial = materialFactory({ color: 0xe3a14a, emissive: 0x6d4319, emissiveIntensity: 0.18 });
        const eyeMaterial = materialFactory({ color: 0x141414, emissive: 0x000000, emissiveIntensity: 0 });
        const bodyGeometry = new THREE.SphereGeometry(playerState.width * 0.42, 18, 16);
        const body = new THREE.Mesh(bodyGeometry, featherMaterial);
        body.scale.set(1.15, 0.95, 1.4);
        body.castShadow = true;
        body.receiveShadow = true;
        outlineAttacher(body, bodyGeometry);
        this.bodyRoot.add(body);
        this.flashMaterials.push(body.material);
        const chestGeometry = new THREE.SphereGeometry(playerState.width * 0.28, 16, 14);
        const chest = new THREE.Mesh(chestGeometry, featherMaterial);
        chest.position.set(0, -playerState.height * 0.08, playerState.depth * 0.18);
        chest.scale.set(1.1, 0.85, 1.05);
        chest.castShadow = true;
        chest.receiveShadow = true;
        outlineAttacher(chest, chestGeometry);
        this.bodyRoot.add(chest);
        this.flashMaterials.push(chest.material);
        const tailGeometry = new THREE.BoxGeometry(playerState.width * 0.18, playerState.height * 0.3, playerState.depth * 0.16);
        const tailOffsets = [-0.18, 0, 0.18];
        for (const [index, offset] of tailOffsets.entries()) {
            const tail = new THREE.Mesh(tailGeometry, featherMaterial);
            tail.position.set(offset, playerState.height * 0.1 + Math.abs(offset) * 0.18, -playerState.depth * 0.56);
            tail.rotation.x = -0.45 - Math.abs(offset) * 0.12;
            tail.rotation.z = offset * 1.3;
            tail.scale.y = 1 + index * 0.18;
            tail.castShadow = true;
            outlineAttacher(tail, tailGeometry);
            this.bodyRoot.add(tail);
            this.flashMaterials.push(tail.material);
        }
        const headGeometry = new THREE.SphereGeometry(playerState.width * 0.23, 16, 14);
        const headMesh = new THREE.Mesh(headGeometry, featherMaterial);
        headMesh.castShadow = true;
        headMesh.receiveShadow = true;
        outlineAttacher(headMesh, headGeometry);
        this.head.add(headMesh);
        this.flashMaterials.push(headMesh.material);
        this.head.position.set(0, playerState.height * 0.28, playerState.depth * 0.44);
        this.bodyRoot.add(this.head);
        const beakGeometry = new THREE.ConeGeometry(playerState.width * 0.08, playerState.depth * 0.28, 4);
        const beak = new THREE.Mesh(beakGeometry, beakMaterial);
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, -playerState.height * 0.03, playerState.depth * 0.2);
        beak.castShadow = true;
        outlineAttacher(beak, beakGeometry);
        this.head.add(beak);
        this.flashMaterials.push(beak.material);
        const combGeometry = new THREE.BoxGeometry(playerState.width * 0.08, playerState.height * 0.12, playerState.depth * 0.05);
        for (const offset of [-0.08, 0, 0.08]) {
            const comb = new THREE.Mesh(combGeometry, combMaterial);
            comb.position.set(offset, playerState.height * 0.18 + (offset === 0 ? 0.03 : 0), playerState.depth * 0.02);
            comb.rotation.z = offset * -0.8;
            comb.castShadow = true;
            outlineAttacher(comb, combGeometry);
            this.head.add(comb);
            this.flashMaterials.push(comb.material);
        }
        const wattleGeometry = new THREE.SphereGeometry(playerState.width * 0.055, 10, 10);
        for (const offset of [-0.04, 0.04]) {
            const wattle = new THREE.Mesh(wattleGeometry, combMaterial);
            wattle.position.set(offset, -playerState.height * 0.11, playerState.depth * 0.12);
            wattle.scale.y = 1.3;
            wattle.castShadow = true;
            outlineAttacher(wattle, wattleGeometry);
            this.head.add(wattle);
            this.flashMaterials.push(wattle.material);
        }
        const eyeGeometry = new THREE.SphereGeometry(playerState.width * 0.03, 8, 8);
        for (const offset of [-0.12, 0.12]) {
            const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
            eye.position.set(offset, playerState.height * 0.04, playerState.depth * 0.18);
            this.head.add(eye);
        }
        this.leftWing.position.set(playerState.width * 0.48, playerState.height * 0.04, 0);
        this.rightWing.position.set(-playerState.width * 0.48, playerState.height * 0.04, 0);
        this.bodyRoot.add(this.leftWing);
        this.bodyRoot.add(this.rightWing);
        const wingGeometry = new THREE.BoxGeometry(playerState.width * 0.14, playerState.height * 0.52, playerState.depth * 0.62);
        const leftWingMesh = new THREE.Mesh(wingGeometry, wingMaterial);
        leftWingMesh.position.y = -playerState.height * 0.12;
        leftWingMesh.rotation.z = -0.22;
        leftWingMesh.castShadow = true;
        leftWingMesh.receiveShadow = true;
        outlineAttacher(leftWingMesh, wingGeometry);
        this.leftWing.add(leftWingMesh);
        this.flashMaterials.push(leftWingMesh.material);
        const rightWingMesh = leftWingMesh.clone();
        rightWingMesh.rotation.z = 0.22;
        this.rightWing.add(rightWingMesh);
        this.flashMaterials.push(rightWingMesh.material);
        this.leftLeg.position.set(playerState.width * 0.16, -playerState.height * 0.3, playerState.depth * 0.12);
        this.rightLeg.position.set(-playerState.width * 0.16, -playerState.height * 0.3, playerState.depth * 0.12);
        this.bodyRoot.add(this.leftLeg);
        this.bodyRoot.add(this.rightLeg);
        const legGeometry = new THREE.BoxGeometry(playerState.width * 0.08, playerState.height * 0.36, playerState.depth * 0.08);
        const footGeometry = new THREE.BoxGeometry(playerState.width * 0.26, playerState.height * 0.05, playerState.depth * 0.16);
        for (const leg of [this.leftLeg, this.rightLeg]) {
            const legMesh = new THREE.Mesh(legGeometry, legMaterial);
            legMesh.position.y = -playerState.height * 0.18;
            legMesh.castShadow = true;
            outlineAttacher(legMesh, legGeometry);
            leg.add(legMesh);
            this.flashMaterials.push(legMesh.material);
            const foot = new THREE.Mesh(footGeometry, legMaterial);
            foot.position.set(0, -playerState.height * 0.3, playerState.depth * 0.05);
            foot.castShadow = true;
            outlineAttacher(foot, footGeometry);
            leg.add(foot);
            this.flashMaterials.push(foot.material);
        }
        this.bodyRoot.rotation.x = -0.08;
        this.bodyRoot.rotation.y = Math.PI;
        this.bodyRoot.position.y = -playerState.height * 0.03;
        this.thruster = new THREE.Mesh(new THREE.ConeGeometry(TUNING.thruster.xRadius, TUNING.thruster.height, TUNING.thruster.radialSegments), new THREE.MeshBasicMaterial({ color: 0x8be6ff, transparent: true, opacity: 0.0 }));
        this.thruster.rotation.x = Math.PI;
        scene.add(this.thruster);
    }
    updatePosition(position, height) {
        this.group.position.set(position.x, position.y + height * 0.5, position.z);
    }
    updateAnimation(player, elapsedTime) {
        const rising = !player.grounded && player.vel.y > 0.35;
        const falling = !player.grounded && player.vel.y < -0.35;
        const runCycle = Math.sin(elapsedTime * 18);
        const runLift = Math.max(0, Math.sin(elapsedTime * 36));
        if (player.grounded) {
            this.bodyRoot.position.y = -0.06 + runLift * 0.05;
            this.bodyRoot.rotation.x = -0.12 + runCycle * 0.08;
            this.head.rotation.x = -runCycle * 0.06;
            this.leftLeg.rotation.x = runCycle * 0.85;
            this.rightLeg.rotation.x = -runCycle * 0.85;
            this.leftWing.rotation.z = 0.2 + runCycle * 0.08;
            this.rightWing.rotation.z = -0.2 - runCycle * 0.08;
            this.leftWing.rotation.x = -0.18;
            this.rightWing.rotation.x = -0.18;
            return;
        }
        this.bodyRoot.position.y = -0.04;
        this.leftLeg.rotation.x = -1.05;
        this.rightLeg.rotation.x = -1.05;
        if (rising) {
            const flap = Math.sin(elapsedTime * 36);
            this.bodyRoot.rotation.x = -0.02;
            this.head.rotation.x = 0.12;
            this.leftWing.rotation.z = 0.65 + flap * 0.45;
            this.rightWing.rotation.z = -0.65 - flap * 0.45;
            this.leftWing.rotation.x = 0.18;
            this.rightWing.rotation.x = 0.18;
            return;
        }
        if (falling) {
            this.bodyRoot.rotation.x = 0.14;
            this.head.rotation.x = -0.08;
            this.leftWing.rotation.z = 1.15;
            this.rightWing.rotation.z = -1.15;
            this.leftWing.rotation.x = -0.12;
            this.rightWing.rotation.x = -0.12;
            return;
        }
        this.bodyRoot.rotation.x = 0.04;
        this.head.rotation.x = 0;
        this.leftWing.rotation.z = 0.55;
        this.rightWing.rotation.z = -0.55;
        this.leftWing.rotation.x = 0.05;
        this.rightWing.rotation.x = 0.05;
    }
    updateFlip(active, flipDirection, flipTimer, flipDuration, flipTurns) {
        if (active) {
            const flipProgress = 1 - flipTimer / flipDuration;
            this.group.rotation.z = flipDirection * flipProgress * Math.PI * 2 * flipTurns;
            return;
        }
        this.group.rotation.z *= 0.78;
        if (Math.abs(this.group.rotation.z) < 0.01) {
            this.group.rotation.z = 0;
        }
    }
    triggerHitFlash(duration = 0.36) {
        this.hitFlashTimer = Math.max(this.hitFlashTimer, duration);
    }
    updateHitFlash(dt) {
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
        const flashing = this.hitFlashTimer > 0 && Math.floor(this.hitFlashTimer * 26) % 2 === 0;
        for (const material of this.flashMaterials) {
            if (!(material instanceof THREE.MeshStandardMaterial)) {
                continue;
            }
            if (flashing) {
                material.emissive.setRGB(1.2, 0.18, 0.18);
                material.emissiveIntensity = 0.95;
            }
        }
        if (!flashing) {
            for (const material of this.flashMaterials) {
                if (!(material instanceof THREE.MeshStandardMaterial)) {
                    continue;
                }
                if (material.color.getHex() === 0xf6f1db) {
                    material.emissive.setHex(0x4d4432);
                    material.emissiveIntensity = 0.18;
                }
                else if (material.color.getHex() === 0xf0ead4) {
                    material.emissive.setHex(0x403a2f);
                    material.emissiveIntensity = 0.16;
                }
                else if (material.color.getHex() === 0xf1a52c) {
                    material.emissive.setHex(0x6f4310);
                    material.emissiveIntensity = 0.22;
                }
                else if (material.color.getHex() === 0xd74c45) {
                    material.emissive.setHex(0x5e1a18);
                    material.emissiveIntensity = 0.28;
                }
                else if (material.color.getHex() === 0xe3a14a) {
                    material.emissive.setHex(0x6d4319);
                    material.emissiveIntensity = 0.18;
                }
            }
        }
    }
    updateThruster(position, floating) {
        this.thruster.material.opacity = floating ? TUNING.thruster.opacityWhenFloating : 0;
        this.thruster.position.set(position.x, position.y + TUNING.thruster.yOffset, position.z + TUNING.thruster.zOffset);
    }
}
