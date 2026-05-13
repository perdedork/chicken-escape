import * as THREE from "three";
import { TUNING } from "./config.js";
import { EnvironmentController } from "./game/EnvironmentController.js";
import { shootBossKnife, shootProjectile, spawnBoss, spawnCoinPopup, spawnDoor, spawnPickup, spawnPit, spawnPlatform, spawnTarget, spawnTargetAtPosition, } from "./game/entityHelpers.js";
import { animateTinyChickFlight } from "./game/chickHelpers.js";
import { InputController } from "./game/InputController.js";
import { PlayerRig } from "./game/PlayerRig.js";
import { advanceTrackEntity, getPlayerAabbAt, getRunSurfaceAabb, getRunSurfaces, playerOverPit, rangesOverlap, resetPlayerLandingState, resolveSurfaceSideCollisions, setAmmo, tryJump, updateAmmoSwarm, } from "./game/playerHelpers.js";
import { createRenderAssets } from "./game/renderAssets.js";
import { SceneEntityCollection } from "./game/SceneEntityCollection.js";
const viewport = document.getElementById("viewport");
const scoreEl = document.getElementById("score");
const ammoEl = document.getElementById("ammo");
const coinsEl = document.getElementById("coins");
const statusEl = document.getElementById("status");
const gameOverEl = document.getElementById("game-over");
const gameOverTextEl = document.getElementById("game-over-text");
const restartButtonEl = document.getElementById("restart-button");
let audioContext = null;
const getAudioContext = () => {
    if (typeof window === "undefined") {
        return null;
    }
    const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtor) {
        return null;
    }
    if (!audioContext) {
        audioContext = new AudioCtor();
    }
    if (audioContext.state === "suspended") {
        void audioContext.resume();
    }
    return audioContext;
};
const playPickupChirp = (panX) => {
    const context = getAudioContext();
    if (!context) {
        return;
    }
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(1150 + Math.random() * 180, now);
    oscillator.frequency.exponentialRampToValueAtTime(1850 + Math.random() * 220, now + 0.035);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    panner.pan.value = THREE.MathUtils.clamp(panX / corridorHalfWidth, -1, 1);
    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.09);
};
let floorShaderProgram = null;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0d1730, 30, 220);
scene.background = new THREE.Color(0x162746);
const camera = new THREE.PerspectiveCamera(TUNING.camera.fov, window.innerWidth / window.innerHeight, TUNING.camera.near, TUNING.camera.far);
camera.position.set(TUNING.camera.startX, TUNING.camera.startY, TUNING.camera.startZ);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = TUNING.lighting.enableShadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.style.touchAction = "none";
viewport.appendChild(renderer.domElement);
scene.add(new THREE.AmbientLight(0xffffff, TUNING.lighting.ambientIntensity));
scene.add(new THREE.HemisphereLight(0xa5d8ff, 0x142032, TUNING.lighting.hemiIntensity));
const sun = new THREE.DirectionalLight(0xffffff, TUNING.lighting.sunIntensity);
sun.position.set(TUNING.lighting.sunX, TUNING.lighting.sunY, TUNING.lighting.sunZ);
sun.castShadow = TUNING.lighting.enableShadows;
sun.shadow.mapSize.set(TUNING.lighting.shadowMapSize, TUNING.lighting.shadowMapSize);
sun.shadow.camera.near = TUNING.lighting.shadowNear;
sun.shadow.camera.far = TUNING.lighting.shadowFar;
sun.shadow.camera.left = TUNING.lighting.shadowLeft;
sun.shadow.camera.right = TUNING.lighting.shadowRight;
sun.shadow.camera.top = TUNING.lighting.shadowTop;
sun.shadow.camera.bottom = TUNING.lighting.shadowBottom;
sun.shadow.bias = TUNING.lighting.shadowBias;
scene.add(sun);
const corridorHalfWidth = TUNING.world.corridorHalfWidth;
const floorHeight = TUNING.world.floorHeight;
const forwardSpeed = TUNING.world.forwardSpeed;
const segmentLength = TUNING.world.segmentLength;
const { attachOutline, createSurfaceMaterial, environmentAssets, floorMat, platformMat, pitWallMat, pitEdgeMat, } = createRenderAssets({
    corridorHalfWidth,
    segmentLength,
    onFloorShaderCompile: (shader) => {
        floorShaderProgram = shader;
    },
});
const environment = new EnvironmentController(scene, attachOutline, createSurfaceMaterial, environmentAssets);
const player = {
    pos: new THREE.Vector3(0, floorHeight, 0),
    vel: new THREE.Vector3(0, 0, 0),
    width: TUNING.player.width,
    height: TUNING.player.height,
    depth: TUNING.player.depth,
    moveSpeed: TUNING.player.moveSpeed,
    jumpSpeed: TUNING.player.jumpSpeed,
    wallJumpPush: TUNING.player.wallJumpPush,
    gravity: TUNING.player.gravity,
    maxFall: TUNING.player.maxFall,
    grounded: true,
    touchingLeftWall: false,
    touchingRightWall: false,
    canFloat: true,
    floatTimer: 0,
    floatDuration: TUNING.player.floatDuration,
    ammo: 0,
    maxAmmo: TUNING.player.maxAmmo,
    shootCooldown: 0,
    wallJumpBoostVelocity: 0,
    wallJumpBoostTimer: 0,
    wallFlipActive: false,
    wallFlipTimer: 0,
    wallFlipDirection: 0,
    maxHits: TUNING.player.maxHits,
};
const playerRig = new PlayerRig(scene, player, createSurfaceMaterial, attachOutline);
let score = 0;
let distance = 0;
let pickupTimer = 0;
let targetTimer = 0;
let doorTimer = 0;
let platformTimer = 0;
let pitTimer = 0;
let elapsed = 0;
let hitsTaken = 0;
let gameOver = false;
let enemiesDefeated = 0;
let coins = 0;
let nextCoinAtDefeatCount = TUNING.coins.awardEveryDefeats;
let nextBossSpawnDistance = TUNING.boss.spawnEveryDistance;
const pickups = new SceneEntityCollection();
const targets = new SceneEntityCollection();
const projectiles = new SceneEntityCollection();
const bosses = new SceneEntityCollection();
const bossKnives = new SceneEntityCollection();
const coinPopups = new SceneEntityCollection();
const doors = new SceneEntityCollection();
const platforms = new SceneEntityCollection();
const pits = new SceneEntityCollection();
const cleanupCollections = [pickups, targets, projectiles, bosses, bossKnives, coinPopups, doors, platforms, pits];
const ammoSwarm = [];
const applyAmmoCount = (nextAmmo) => {
    setAmmo({
        ammoSwarm,
        attachOutline,
        floorHeight,
        player,
        scene,
        createSurfaceMaterial,
    }, nextAmmo);
};
const loadStoredCoins = () => {
    if (typeof window === "undefined") {
        return 0;
    }
    const raw = window.localStorage.getItem(TUNING.coins.storageKey);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};
const persistCoins = () => {
    if (typeof window === "undefined") {
        return;
    }
    window.localStorage.setItem(TUNING.coins.storageKey, `${coins}`);
};
const awardCoin = () => {
    coins += 1;
    persistCoins();
    spawnCoinPopup({
        scene,
        attachOutline,
        coinPopups,
        createSurfaceMaterial,
        player,
    });
};
const registerEnemyDefeat = () => {
    enemiesDefeated += 1;
    if (enemiesDefeated >= nextCoinAtDefeatCount) {
        awardCoin();
        nextCoinAtDefeatCount += TUNING.coins.awardEveryDefeats;
    }
};
const cleanupInactive = () => {
    for (const collection of cleanupCollections) {
        collection.cleanupInactive(scene);
    }
};
const deactivateCollection = (collection) => {
    for (const entity of collection) {
        entity.active = false;
    }
};
const input = new InputController(renderer.domElement, {
    onJump: () => {
        if (gameOver)
            return;
        tryJump(player, input.horizontalIntent);
        input.resetJumpHold();
    },
    onShoot: () => {
        if (gameOver)
            return;
        shootProjectile({
            scene,
            attachOutline,
            projectiles,
            ammoSwarm,
            player,
            createSurfaceMaterial,
            floorHeight,
        });
    },
});
coins = loadStoredCoins();
window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
const resetRun = () => {
    score = 0;
    distance = 0;
    pickupTimer = 0;
    targetTimer = 0;
    doorTimer = 0;
    platformTimer = 0;
    pitTimer = 0;
    elapsed = 0;
    hitsTaken = 0;
    gameOver = false;
    enemiesDefeated = 0;
    nextCoinAtDefeatCount = TUNING.coins.awardEveryDefeats;
    nextBossSpawnDistance = TUNING.boss.spawnEveryDistance;
    deactivateCollection(pickups);
    deactivateCollection(targets);
    deactivateCollection(projectiles);
    deactivateCollection(bosses);
    deactivateCollection(bossKnives);
    deactivateCollection(coinPopups);
    deactivateCollection(doors);
    deactivateCollection(platforms);
    deactivateCollection(pits);
    cleanupInactive();
    applyAmmoCount(0);
    player.pos.set(0, floorHeight, 0);
    player.vel.set(0, 0, 0);
    player.grounded = true;
    player.touchingLeftWall = false;
    player.touchingRightWall = false;
    player.canFloat = true;
    player.floatTimer = 0;
    player.shootCooldown = 0;
    player.wallJumpBoostVelocity = 0;
    player.wallJumpBoostTimer = 0;
    player.wallFlipActive = false;
    player.wallFlipTimer = 0;
    player.wallFlipDirection = 0;
    resetPlayerLandingState(player, floorHeight);
    applyAmmoCount(TUNING.player.initialAmmo);
    gameOverTextEl.textContent = `The chicken is out of hits. Coins banked: ${coins}.`;
    gameOverEl.classList.remove("visible");
    playerRig.updatePosition(player.pos, player.height);
    updateHud();
    previous = performance.now();
};
restartButtonEl.addEventListener("click", resetRun);
const updateSpawnTimers = () => {
    if (pickupTimer >= TUNING.spawn.pickupEvery) {
        spawnPickup({ scene, pickups, createSurfaceMaterial, attachOutline });
        pickupTimer = 0;
    }
    if (targetTimer >= TUNING.spawn.targetEvery) {
        spawnTarget({ scene, targets, createSurfaceMaterial, attachOutline, floorHeight });
        targetTimer = 0;
    }
    if (doorTimer >= TUNING.spawn.doorEvery) {
        spawnDoor({ scene, doors, createSurfaceMaterial, attachOutline, corridorHalfWidth });
        doorTimer = 0;
    }
    if (platformTimer >= TUNING.spawn.platformEvery) {
        spawnPlatform({ scene, platforms, platformMat, attachOutline, corridorHalfWidth, floorHeight });
        platformTimer = 0;
    }
    if (pitTimer >= TUNING.spawn.pitEvery) {
        spawnPit({ scene, pits, floorMat, pitWallMat, pitEdgeMat, corridorHalfWidth, floorHeight });
        pitTimer = 0;
    }
};
const spawnBossesForDistance = () => {
    while (distance >= nextBossSpawnDistance) {
        spawnBoss({
            scene,
            attachOutline,
            bosses,
            createSurfaceMaterial,
            corridorHalfWidth,
            floorHeight,
        });
        nextBossSpawnDistance += TUNING.boss.spawnEveryDistance;
    }
};
const updatePlayerMovement = (dt) => {
    player.shootCooldown = Math.max(0, player.shootCooldown - dt);
    player.wallJumpBoostTimer = Math.max(0, player.wallJumpBoostTimer - dt);
    input.step(dt);
    if (player.wallFlipActive) {
        player.wallFlipTimer = Math.max(0, player.wallFlipTimer - dt);
        if (player.wallFlipTimer === 0) {
            player.wallFlipActive = false;
            player.canFloat = true;
        }
    }
    const previousX = player.pos.x;
    const previousY = player.pos.y;
    const inputX = input.horizontalIntent;
    const wallJumpBoost = player.wallJumpBoostTimer > 0
        ? (player.wallJumpBoostTimer / TUNING.player.wallJumpBoostDuration) * player.wallJumpBoostVelocity
        : 0;
    player.vel.x = inputX * player.moveSpeed + wallJumpBoost;
    const floatInput = input.jumpHeld && input.jumpHoldTime >= TUNING.player.floatHoldThreshold;
    const canFloatNow = !player.grounded && player.canFloat && floatInput && player.vel.y <= 0;
    if (canFloatNow && player.floatTimer < player.floatDuration) {
        player.floatTimer += dt;
        const downwardSpeed = Math.max(0, -player.vel.y);
        const floatGravityScale = TUNING.player.floatDescentGravityScale / (1 + Math.log1p(downwardSpeed * TUNING.player.floatLogFactor));
        player.vel.y -= player.gravity * floatGravityScale * dt;
    }
    else {
        player.vel.y -= player.gravity * dt;
    }
    if (!floatInput || player.floatTimer >= player.floatDuration) {
        player.canFloat = player.floatTimer < player.floatDuration;
    }
    player.vel.y = Math.max(player.vel.y, player.maxFall);
    player.pos.x += player.vel.x * dt;
    player.pos.y += player.vel.y * dt;
    player.touchingLeftWall = false;
    player.touchingRightWall = false;
    const leftBound = -corridorHalfWidth + player.width * 0.5;
    const rightBound = corridorHalfWidth - player.width * 0.5;
    if (player.pos.x <= leftBound) {
        player.pos.x = leftBound;
        player.touchingLeftWall = true;
    }
    if (player.pos.x >= rightBound) {
        player.pos.x = rightBound;
        player.touchingRightWall = true;
    }
    return { previousX, previousY, floatInput };
};
const updateSurfaceLanding = (previousY, runSurfaces) => {
    let landedOnSurface = false;
    const previousBottom = previousY;
    for (const surface of runSurfaces) {
        if (!surface.active)
            continue;
        const playerAabb = getPlayerAabbAt(player, player.pos.x, player.pos.y, player.pos.z);
        const surfaceAabb = getRunSurfaceAabb(surface);
        const overlapsXZ = rangesOverlap(playerAabb.minX, playerAabb.maxX, surfaceAabb.minX, surfaceAabb.maxX) &&
            rangesOverlap(playerAabb.minZ, playerAabb.maxZ, surfaceAabb.minZ, surfaceAabb.maxZ);
        if (!overlapsXZ)
            continue;
        const surfaceTop = surfaceAabb.maxY;
        const currentBottom = player.pos.y;
        const isLanding = player.vel.y <= 0 &&
            previousBottom >= surfaceTop - TUNING.collision.landingToleranceTop &&
            currentBottom <= surfaceTop + TUNING.collision.landingToleranceBottom;
        if (isLanding) {
            resetPlayerLandingState(player, surfaceTop);
            landedOnSurface = true;
            break;
        }
    }
    if (!landedOnSurface) {
        if (player.pos.y <= floorHeight && !playerOverPit(player, pits)) {
            resetPlayerLandingState(player, floorHeight);
        }
        else {
            player.grounded = false;
        }
    }
};
const updatePickups = (dt, worldSpeed) => {
    for (const pickup of pickups.activeItems()) {
        pickup.mesh.position.z += worldSpeed * dt;
        pickup.chirpTimer -= dt;
        pickup.chirpPulse = Math.max(0, pickup.chirpPulse - dt * 3.8);
        if (!pickup.collected) {
            const flap = Math.sin(elapsed * TUNING.pickups.flapSpeed + pickup.flapPhase);
            pickup.bodyRoot.position.y = -TUNING.pickups.cageHeight * 0.16 + Math.max(0, flap) * 0.08;
            pickup.bodyRoot.rotation.x = pickup.suspended ? 0.06 : -0.02;
            pickup.head.rotation.x = 0.12 + flap * 0.08;
            pickup.head.scale.setScalar(1 + pickup.chirpPulse * 0.12);
            pickup.leftWing.rotation.z = 0.82 + flap * 0.5;
            pickup.rightWing.rotation.z = -0.82 - flap * 0.5;
            pickup.leftWing.rotation.x = 0.18;
            pickup.rightWing.rotation.x = 0.18;
            if (pickup.chirpTimer <= 0) {
                pickup.chirpTimer = TUNING.pickups.chirpEveryMin + Math.random() * (TUNING.pickups.chirpEveryMax - TUNING.pickups.chirpEveryMin);
                pickup.chirpPulse = 1;
                playPickupChirp(pickup.mesh.position.x);
            }
        }
        else {
            pickup.collectTimer += dt;
            const progress = Math.min(1, pickup.collectTimer / TUNING.pickups.collectDuration);
            const popProgress = Math.min(1, progress / 0.32);
            const hoverBlend = THREE.MathUtils.smoothstep(progress, 0.25, 0.65);
            const followTarget = new THREE.Vector3(player.pos.x, player.pos.y + player.height * 0.95, player.pos.z + 0.45);
            pickup.followerRoot.position.lerp(followTarget, hoverBlend * 0.16);
            pickup.chickRoot.position.y =
                -TUNING.pickups.cageHeight * 0.16 +
                    Math.sin(popProgress * Math.PI) * 1.35 +
                    hoverBlend * 0.9;
            pickup.chickRoot.position.z = -popProgress * 0.45;
            pickup.bodyRoot.rotation.x = -0.25;
            pickup.head.rotation.x = -0.1;
            pickup.head.scale.setScalar(1);
            const collectFlap = Math.sin(elapsed * (TUNING.pickups.flapSpeed + 10) + pickup.flapPhase);
            pickup.leftWing.rotation.z = 1 + collectFlap * 0.35;
            pickup.rightWing.rotation.z = -1 - collectFlap * 0.35;
            pickup.leftWing.rotation.x = 0.24;
            pickup.rightWing.rotation.x = 0.24;
            pickup.rewardLabel.visible = true;
            pickup.rewardLabel.position.set(0.1, 1.15 + progress * 0.55, 0.12);
            const labelPulse = 1 + Math.sin(progress * Math.PI * 10) * 0.08;
            pickup.rewardLabel.scale.set(2.7 * (1 + (1 - progress) * 0.22) * labelPulse, 1.35 * labelPulse, 1);
            const labelMaterial = pickup.rewardLabel.material;
            labelMaterial.opacity = Math.max(0, 1 - progress * 1.1);
            for (const [index, star] of pickup.stars.entries()) {
                if (!star.mesh.visible) {
                    star.mesh.visible = true;
                    star.mesh.material.opacity = 1;
                }
                star.mesh.position.addScaledVector(star.velocity, dt);
                star.mesh.rotation.x += dt * (8 + index);
                star.mesh.rotation.y += dt * (12 + index * 0.4);
                star.velocity.y -= 3.4 * dt;
                const hue = (elapsed * 1.9 + star.hueOffset + index * 0.11) % 1;
                const material = star.mesh.material;
                material.color.setHSL(hue, 0.95, 0.68);
                material.emissive.setHSL((hue + 0.08) % 1, 1, 0.5);
                material.opacity = 1 - progress;
            }
            if (progress >= 1) {
                pickup.active = false;
            }
        }
        const dx = Math.abs(pickup.mesh.position.x - player.pos.x);
        const dy = Math.abs(pickup.mesh.position.y - (player.pos.y + TUNING.pickups.yRadius));
        const dz = Math.abs(pickup.mesh.position.z - player.pos.z);
        if (!pickup.collected && dx < TUNING.pickups.radius && dy < TUNING.pickups.yRadius && dz < TUNING.pickups.zRadius) {
            pickup.collected = true;
            pickup.collectTimer = 0;
            pickup.followerRoot.visible = true;
            pickup.followerRoot.position.copy(pickup.mesh.position);
            pickup.mesh.remove(pickup.chickRoot);
            pickup.followerRoot.add(pickup.chickRoot);
            pickup.rewardLabel.visible = true;
            pickup.rewardLabel.material.opacity = 1;
            for (const star of pickup.stars) {
                pickup.mesh.remove(star.mesh);
                star.mesh.position.set(0, 0, 0);
                pickup.followerRoot.add(star.mesh);
            }
            applyAmmoCount(player.ammo + pickup.reward);
            score += TUNING.scoring.pickupBonus;
            playPickupChirp(pickup.mesh.position.x * 0.8);
        }
        if (pickup.mesh.position.z > TUNING.despawn.runnerObjectsZ) {
            pickup.active = false;
        }
    }
};
const updateTargets = (dt, worldSpeed) => {
    for (const target of targets.activeItems()) {
        target.mesh.rotation.x += dt * TUNING.targets.rotationXSpeed;
        target.mesh.rotation.y += dt * TUNING.targets.rotationYSpeed;
        target.mesh.position.z += worldSpeed * dt;
        if (!target.fromDoor) {
            const travelX = target.baseX + Math.sin(elapsed * target.moveSpeed + target.motionPhase) * target.moveAmplitude;
            const minX = -corridorHalfWidth + target.width * 0.5;
            const maxX = corridorHalfWidth - target.width * 0.5;
            target.mesh.position.x = THREE.MathUtils.clamp(travelX, minX, maxX);
        }
        if (target.mesh.position.z > TUNING.despawn.runnerObjectsZ) {
            target.active = false;
        }
    }
};
const updateDoors = (dt, worldSpeed) => {
    for (const door of doors.activeItems()) {
        door.root.position.z += worldSpeed * dt;
        if (!door.decisionMade && door.root.position.z >= door.triggerZ) {
            door.decisionMade = true;
            door.willOpen = Math.random() < TUNING.doors.openChance;
            if (door.willOpen) {
                door.revealedTarget = spawnTargetAtPosition({
                    scene,
                    targets,
                    createSurfaceMaterial,
                    attachOutline,
                    position: new THREE.Vector3(door.targetClosedX, floorHeight + TUNING.targets.height * 0.5, door.root.position.z),
                    fromDoor: true,
                });
            }
        }
        if (door.willOpen) {
            door.openProgress = Math.min(1, door.openProgress + dt * TUNING.doors.openSpeed);
        }
        door.panelPivot.rotation.y = -door.openAngle * door.openProgress;
        if (door.revealedTarget?.active) {
            door.revealedTarget.mesh.position.x = THREE.MathUtils.lerp(door.targetClosedX, door.targetOpenX, door.openProgress);
        }
        if (door.root.position.z > TUNING.doors.frontCullZ) {
            door.active = false;
        }
    }
};
const updateProjectiles = (dt) => {
    for (const projectile of projectiles.activeItems()) {
        projectile.mesh.position.addScaledVector(projectile.velocity, dt);
        animateTinyChickFlight({
            root: projectile.mesh,
            bodyRoot: projectile.bodyRoot,
            leftWing: projectile.leftWing,
            rightWing: projectile.rightWing,
            head: projectile.head,
        }, projectile.velocity);
        projectile.shadow.position.set(projectile.mesh.position.x, floorHeight + 0.01, projectile.mesh.position.z);
        const projectileHeight = Math.max(0, projectile.mesh.position.y - floorHeight);
        projectile.shadow.material.opacity =
            TUNING.projectile.shadowOpacity / (1 + projectileHeight * 0.8);
        if (projectile.mesh.position.z < TUNING.projectile.minZ || projectile.mesh.position.z > TUNING.projectile.maxZ) {
            projectile.active = false;
            continue;
        }
        for (const target of targets.activeItems()) {
            const dx = Math.abs(target.mesh.position.x - projectile.mesh.position.x);
            const dy = Math.abs(target.mesh.position.y - projectile.mesh.position.y);
            const dz = Math.abs(target.mesh.position.z - projectile.mesh.position.z);
            if (dx < TUNING.targets.hitWidth && dy < TUNING.targets.hitHeight && dz < TUNING.targets.hitDepth) {
                target.active = false;
                projectile.active = false;
                applyAmmoCount(player.ammo + target.reward);
                score += TUNING.scoring.targetBonus;
                registerEnemyDefeat();
                break;
            }
        }
        if (!projectile.active) {
            continue;
        }
        for (const boss of bosses.activeItems()) {
            const dx = Math.abs(boss.root.position.x - projectile.mesh.position.x);
            const dy = Math.abs(boss.root.position.y - projectile.mesh.position.y);
            const dz = Math.abs(boss.root.position.z - projectile.mesh.position.z);
            if (dx < boss.width * 0.5 && dy < boss.height * 0.5 && dz < boss.depth * 0.5) {
                projectile.active = false;
                boss.health -= 1;
                const healthRatio = Math.max(0, boss.health / boss.maxHealth);
                const bossMaterial = boss.body.material;
                bossMaterial.emissiveIntensity = 0.35 + healthRatio * 0.5;
                bossMaterial.color.setHSL(0.57, 0.86, 0.48 + (1 - healthRatio) * 0.12);
                if (boss.health <= 0) {
                    boss.active = false;
                    applyAmmoCount(player.ammo + boss.reward);
                    score += TUNING.boss.scoreBonus;
                    registerEnemyDefeat();
                }
                break;
            }
        }
    }
};
const getBossSafeTargetX = (boss) => {
    const minX = -corridorHalfWidth + boss.width * 0.5;
    const maxX = corridorHalfWidth - boss.width * 0.5;
    const candidateXs = [minX, 0, maxX];
    let bestX = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidateX of candidateXs) {
        let blocked = false;
        for (const platform of platforms.activeItems()) {
            const closeInZ = platform.mesh.position.z > boss.root.position.z - TUNING.boss.navigationLookBehind &&
                platform.mesh.position.z < boss.root.position.z + TUNING.boss.navigationLookAhead;
            if (!closeInZ) {
                continue;
            }
            const overlapsX = Math.abs(platform.mesh.position.x - candidateX) < (platform.width + boss.width) * 0.5;
            if (overlapsX) {
                blocked = true;
                break;
            }
        }
        if (blocked) {
            continue;
        }
        const distanceToCandidate = Math.abs(candidateX - boss.root.position.x);
        if (distanceToCandidate < bestDistance) {
            bestDistance = distanceToCandidate;
            bestX = candidateX;
        }
    }
    return bestX;
};
const updateBosses = (dt, worldSpeed) => {
    for (const boss of bosses.activeItems()) {
        boss.fireCooldown -= dt;
        boss.chargeCooldown -= dt;
        boss.body.rotation.y += dt * 0.9;
        boss.body.rotation.x = Math.sin(elapsed * 2.6 + boss.root.position.z * 0.05) * 0.1;
        if (!boss.charging && !boss.retreating && boss.chargeCooldown <= 0 && Math.random() < TUNING.boss.chargeChancePerSecond * dt) {
            boss.charging = true;
            boss.retreating = false;
            boss.chargeTimer = TUNING.boss.chargeDuration;
            boss.chargeCooldown = THREE.MathUtils.randFloat(TUNING.boss.chargeCooldownMin, TUNING.boss.chargeCooldownMax);
        }
        let shouldJump = false;
        for (const pit of pits.activeItems()) {
            const closeInZ = pit.root.position.z > boss.root.position.z - TUNING.boss.navigationLookBehind &&
                pit.root.position.z < boss.root.position.z + TUNING.boss.navigationLookAhead;
            const overlapsX = Math.abs(pit.root.position.x - boss.root.position.x) < (pit.width + boss.width) * 0.5;
            if (closeInZ && overlapsX) {
                shouldJump = true;
                break;
            }
        }
        if (!shouldJump) {
            const safeX = getBossSafeTargetX(boss);
            if (safeX !== null) {
                boss.moveTargetX = safeX;
            }
            else {
                for (const platform of platforms.activeItems()) {
                    const closeInZ = platform.mesh.position.z > boss.root.position.z - TUNING.boss.navigationLookBehind &&
                        platform.mesh.position.z < boss.root.position.z + TUNING.boss.navigationLookAhead;
                    const overlapsX = Math.abs(platform.mesh.position.x - boss.root.position.x) < (platform.width + boss.width) * 0.5;
                    if (closeInZ && overlapsX) {
                        shouldJump = true;
                        break;
                    }
                }
            }
        }
        if (shouldJump && boss.grounded) {
            boss.verticalVelocity = boss.jumpVelocity;
            boss.grounded = false;
        }
        boss.root.position.x = THREE.MathUtils.damp(boss.root.position.x, boss.moveTargetX, boss.moveSpeed, dt);
        boss.root.position.x = THREE.MathUtils.clamp(boss.root.position.x, -corridorHalfWidth + boss.width * 0.5, corridorHalfWidth - boss.width * 0.5);
        let targetZ = boss.standoffZ;
        if (boss.charging) {
            targetZ = boss.chargeCloseZ;
            boss.chargeTimer -= dt;
            if (boss.root.position.z >= boss.chargeCloseZ - 0.9 || boss.chargeTimer <= 0) {
                boss.charging = false;
                boss.retreating = true;
            }
        }
        else if (boss.retreating) {
            targetZ = boss.standoffZ;
            if (boss.root.position.z <= boss.standoffZ + 0.75) {
                boss.retreating = false;
            }
        }
        boss.root.position.z = THREE.MathUtils.damp(boss.root.position.z, targetZ, boss.charging ? boss.approachSpeed * 2.9 : boss.approachSpeed, dt);
        if (!boss.grounded) {
            boss.verticalVelocity -= TUNING.boss.gravity * dt;
            boss.root.position.y += boss.verticalVelocity * dt;
            if (boss.root.position.y <= floorHeight + TUNING.boss.y) {
                boss.root.position.y = floorHeight + TUNING.boss.y;
                boss.verticalVelocity = 0;
                boss.grounded = true;
            }
        }
        if (boss.fireCooldown <= 0) {
            shootBossKnife({
                scene,
                attachOutline,
                bossKnives,
                boss,
                player,
                createSurfaceMaterial,
                floorHeight,
            });
            boss.fireCooldown = THREE.MathUtils.randFloat(TUNING.boss.fireEveryMin, boss.charging ? TUNING.boss.fireEveryMin + 0.2 : TUNING.boss.fireEveryMax);
        }
        if (boss.root.position.z - boss.depth * 0.5 > TUNING.boss.frontCullZ) {
            boss.active = false;
        }
    }
};
const updateBossKnives = (dt) => {
    for (const knife of bossKnives.activeItems()) {
        knife.velocity.y -= knife.gravity * dt;
        knife.root.position.addScaledVector(knife.velocity, dt);
        knife.root.rotation.x += knife.spin.x * dt;
        knife.root.rotation.y += knife.spin.y * dt;
        knife.root.rotation.z += knife.spin.z * dt;
        knife.shadow.position.set(knife.root.position.x, floorHeight + 0.01, knife.root.position.z);
        const knifeHeight = Math.max(0, knife.root.position.y - floorHeight);
        knife.shadow.material.opacity =
            TUNING.bossKnife.shadowOpacity / (1 + knifeHeight * 0.65);
        if (knife.root.position.z < TUNING.bossKnife.minZ ||
            knife.root.position.z > TUNING.bossKnife.maxZ ||
            knife.root.position.y < floorHeight - 2) {
            knife.active = false;
            continue;
        }
        const dx = Math.abs(knife.root.position.x - player.pos.x);
        const dy = Math.abs(knife.root.position.y - (player.pos.y + player.height * 0.5));
        const dz = Math.abs(knife.root.position.z - player.pos.z);
        const collidesWithPlayer = dx < player.width * 0.5 + knife.width * 0.5 + TUNING.bossKnife.collisionPaddingX &&
            dy < player.height * 0.5 + knife.height * 0.5 + TUNING.bossKnife.collisionPaddingY &&
            dz < player.depth * 0.5 + knife.depth * 0.2 + TUNING.bossKnife.collisionPaddingZ;
        if (collidesWithPlayer) {
            knife.active = false;
            applyHit();
            return;
        }
    }
};
const updateCoinPopups = (dt) => {
    for (const popup of coinPopups.activeItems()) {
        popup.life += dt;
        popup.root.position.y += popup.riseSpeed * dt;
        popup.coin.rotation.y += dt * 8;
        popup.coin.rotation.x += dt * 1.5;
        const fade = Math.max(0, 1 - popup.life / popup.duration);
        popup.coin.material.opacity = fade;
        popup.label.material.opacity = fade;
        popup.label.position.y = 0.9 + popup.life * 0.65;
        if (popup.life >= popup.duration) {
            popup.active = false;
        }
    }
};
const updateCameraAndRig = (dt, floatInput) => {
    playerRig.updatePosition(player.pos, player.height);
    playerRig.updateAnimation(player, elapsed);
    playerRig.updateFlip(player.wallFlipActive, player.wallFlipDirection, player.wallFlipTimer, TUNING.player.wallFlipDuration, TUNING.player.wallFlipTurns);
    playerRig.updateHitFlash(dt);
    updateAmmoSwarm({
        ammoSwarm,
        dt,
        elapsedTime: elapsed,
        floorHeight,
        player,
    });
    const floating = !player.grounded && floatInput && player.floatTimer < player.floatDuration;
    playerRig.updateThruster(player.pos, floating);
    camera.position.x +=
        (player.pos.x * TUNING.camera.followXMultiplier - camera.position.x) * TUNING.camera.followLerpX;
    camera.position.y +=
        (TUNING.camera.followYBase + player.pos.y * TUNING.camera.followYMultiplier - camera.position.y) *
            TUNING.camera.followLerpY;
    camera.lookAt(player.pos.x * TUNING.camera.lookAtXMultiplier, TUNING.camera.lookAtYBase + player.pos.y * TUNING.camera.lookAtYMultiplier, TUNING.camera.lookAtZ);
};
const applyHit = () => {
    hitsTaken += 1;
    gameOver = hitsTaken >= player.maxHits;
    playerRig.triggerHitFlash();
    for (const projectile of projectiles.activeItems()) {
        projectile.active = false;
    }
    for (const knife of bossKnives.activeItems()) {
        knife.active = false;
    }
    if (gameOver) {
        player.vel.set(0, 0, 0);
        gameOverTextEl.textContent =
            `The chicken took ${hitsTaken} hits. Distance ${Math.floor(distance)} m. ` +
                `Coins banked: ${coins}. Enemies defeated: ${enemiesDefeated}.`;
        gameOverEl.classList.add("visible");
        return;
    }
    player.pos.set(0, floorHeight, 0);
    player.vel.set(0, 0, 0);
    player.grounded = true;
    player.touchingLeftWall = false;
    player.touchingRightWall = false;
    player.canFloat = true;
    player.floatTimer = 0;
    player.wallJumpBoostTimer = 0;
    player.wallFlipActive = false;
    player.wallFlipTimer = 0;
    player.wallFlipDirection = 0;
    resetPlayerLandingState(player, floorHeight);
};
const updatePlayerHazards = () => {
    if (player.pos.y < floorHeight - 2.5 && playerOverPit(player, pits)) {
        applyHit();
        return;
    }
    const playerCenterY = player.pos.y + player.height * 0.5;
    for (const target of targets.activeItems()) {
        const dx = Math.abs(target.mesh.position.x - player.pos.x);
        const dy = Math.abs(target.mesh.position.y - playerCenterY);
        const dz = Math.abs(target.mesh.position.z - player.pos.z);
        const collidesWithTarget = dx < (player.width * 0.5 + TUNING.targets.hitWidth) &&
            dy < (player.height * 0.5 + TUNING.targets.hitHeight) &&
            dz < (player.depth * 0.5 + TUNING.targets.hitDepth);
        if (collidesWithTarget) {
            target.active = false;
            applyHit();
            return;
        }
    }
};
const updateHud = () => {
    scoreEl.textContent = `Score: ${score}`;
    ammoEl.textContent = `Ammo: ${player.ammo}/${player.maxAmmo}`;
    coinsEl.textContent = `Coins: ${coins}`;
    if (gameOver) {
        statusEl.textContent = `Status: Game Over - Distance ${Math.floor(distance)} m - Bosses ${bosses.length}`;
        return;
    }
    statusEl.textContent =
        `Status: Hits ${hitsTaken}/${player.maxHits} - Distance ${Math.floor(distance)} m - ` +
            `Bosses ${bosses.length}`;
    gameOverEl.classList.remove("visible");
};
const update = (dt) => {
    if (gameOver) {
        updateCameraAndRig(dt, false);
        updateHud();
        return;
    }
    elapsed += dt;
    const worldSpeed = forwardSpeed;
    score += Math.floor(TUNING.scoring.passivePerSecond * dt);
    distance += worldSpeed * dt;
    spawnBossesForDistance();
    const { previousX, previousY, floatInput } = updatePlayerMovement(dt);
    environment.update(worldSpeed, dt, elapsed, floorShaderProgram, pits.activeItems());
    pickupTimer += dt;
    targetTimer += dt;
    doorTimer += dt;
    platformTimer += dt;
    pitTimer += dt;
    updateSpawnTimers();
    updateDoors(dt, worldSpeed);
    for (const platform of platforms.activeItems()) {
        advanceTrackEntity(platform, worldSpeed, dt, TUNING.despawn.platformFrontCullZ);
    }
    for (const pit of pits.activeItems()) {
        advanceTrackEntity(pit, worldSpeed, dt, TUNING.despawn.pitFrontCullZ);
    }
    const runSurfaces = getRunSurfaces(platforms, environment);
    resolveSurfaceSideCollisions({
        player,
        previousX,
        floorHeight,
        surfaces: runSurfaces,
    });
    updateSurfaceLanding(previousY, runSurfaces);
    updatePickups(dt, worldSpeed);
    updateTargets(dt, worldSpeed);
    updateBosses(dt, worldSpeed);
    updateProjectiles(dt);
    updateBossKnives(dt);
    updateCoinPopups(dt);
    updatePlayerHazards();
    cleanupInactive();
    updateCameraAndRig(dt, floatInput);
    updateHud();
};
let previous = performance.now();
applyAmmoCount(TUNING.player.initialAmmo);
const animate = (now) => {
    const dt = Math.min(TUNING.timing.frameDtClamp, (now - previous) / 1000);
    previous = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
};
requestAnimationFrame(animate);
