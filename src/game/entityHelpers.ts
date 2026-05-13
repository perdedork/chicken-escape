import * as THREE from "three";

import { TUNING } from "../config.js";
import { SceneEntityCollection, createSceneEntity } from "./SceneEntityCollection.js";
import type {
  AmmoOrb,
  Boss,
  BossKnifeProjectile,
  CoinPopup,
  Door,
  Pickup,
  Pit,
  Platform,
  Projectile,
  Target,
  PlayerState,
  OutlineAttacher,
  MaterialFactory,
} from "../types.js";
import { createTinyChick } from "./chickHelpers.js";

type RewardMeshEntity = {
  reward: number;
  mesh: THREE.Object3D;
};

type SpawnedMeshOptions = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  position: THREE.Vector3;
  castShadow?: boolean;
  receiveShadow?: boolean;
  outlineScale?: number;
};

type SpawnContext = {
  scene: THREE.Scene;
  attachOutline: OutlineAttacher;
};

type SpawnPickupOptions = SpawnContext & {
  pickups: SceneEntityCollection<Pickup>;
  createSurfaceMaterial: MaterialFactory;
};

type SpawnTargetOptions = SpawnContext & {
  targets: SceneEntityCollection<Target>;
  createSurfaceMaterial: MaterialFactory;
  floorHeight?: number;
};

type SpawnPlatformOptions = SpawnContext & {
  platforms: SceneEntityCollection<Platform>;
  platformMat: THREE.Material;
  corridorHalfWidth: number;
  floorHeight: number;
};

type SpawnBossOptions = SpawnContext & {
  bosses: SceneEntityCollection<Boss>;
  createSurfaceMaterial: MaterialFactory;
  corridorHalfWidth: number;
  floorHeight: number;
};

type SpawnDoorOptions = SpawnContext & {
  doors: SceneEntityCollection<Door>;
  corridorHalfWidth: number;
  createSurfaceMaterial: MaterialFactory;
};

type SpawnPitOptions = {
  scene: THREE.Scene;
  pits: SceneEntityCollection<Pit>;
  floorMat: THREE.MeshStandardMaterial;
  pitWallMat: THREE.Material;
  pitEdgeMat: THREE.Material;
  corridorHalfWidth: number;
  floorHeight: number;
};

type ShootProjectileOptions = SpawnContext & {
  projectiles: SceneEntityCollection<Projectile>;
  ammoSwarm: AmmoOrb[];
  player: PlayerState;
  createSurfaceMaterial: MaterialFactory;
  floorHeight: number;
};

type ShootBossKnifeOptions = SpawnContext & {
  bossKnives: SceneEntityCollection<BossKnifeProjectile>;
  boss: Boss;
  player: PlayerState;
  createSurfaceMaterial: MaterialFactory;
  floorHeight: number;
};

type SpawnCoinPopupOptions = SpawnContext & {
  coinPopups: SceneEntityCollection<CoinPopup>;
  createSurfaceMaterial: MaterialFactory;
  player: PlayerState;
};

export const createOutlinedMesh = (
  { scene, attachOutline }: SpawnContext,
  {
    geometry,
    material,
    position,
    castShadow = false,
    receiveShadow = false,
    outlineScale,
  }: SpawnedMeshOptions,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (outlineScale === undefined) {
    attachOutline(mesh, geometry);
  } else {
    attachOutline(mesh, geometry, outlineScale);
  }
  mesh.position.copy(position);
  scene.add(mesh);
  return mesh;
};

const createRewardEntity = <T extends RewardMeshEntity>(
  collection: SceneEntityCollection<T & { active: boolean; cleanup(scene: THREE.Scene): void }>,
  entity: Omit<T, "active" | "cleanup">,
): T => {
  return collection.add(
    createSceneEntity(entity, entity.mesh) as T & { active: boolean; cleanup(scene: THREE.Scene): void },
  );
};

export const createTargetEntity = (
  collection: SceneEntityCollection<Target>,
  mesh: THREE.Mesh,
  {
    width,
    height,
    depth,
    baseX,
    moveAmplitude,
    moveSpeed,
    motionPhase,
    fromDoor,
  }: Omit<Target, "active" | "cleanup" | "mesh" | "reward">,
): Target => {
  return collection.add(createSceneEntity({
    mesh,
    reward: TUNING.targets.reward,
    width,
    height,
    depth,
    baseX,
    moveAmplitude,
    moveSpeed,
    motionPhase,
    fromDoor,
  }, mesh));
};

const createPopupLabel = (
  text: string,
  {
    width = 384,
    height = 192,
    fillStyle = "#fff7cc",
    strokeStyle = "#2a1d00",
    font = "bold 132px Impact, Haettenschweiler, 'Arial Black', sans-serif",
  }: {
    width?: number;
    height?: number;
    fillStyle?: string;
    strokeStyle?: string;
    font?: string;
  } = {},
): THREE.Sprite => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create popup label");
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width * 0.5, canvas.height * 0.56);
  context.rotate(-0.08);
  context.font = font;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.strokeStyle = strokeStyle;
  context.lineWidth = 20;
  context.strokeText(text, 0, 0);
  context.fillStyle = fillStyle;
  context.fillText(text, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    }),
  );
};

export const spawnPickup = ({
  scene,
  pickups,
  createSurfaceMaterial,
  attachOutline,
}: SpawnPickupOptions): void => {
  const suspended = Math.random() < 0.5;
  const root = new THREE.Group();
  const followerRoot = new THREE.Group();
  root.position.set(
    (Math.random() * 2 - 1) * TUNING.spawn.pickupXRange,
    suspended ? TUNING.pickups.ceilingY : TUNING.pickups.groundY,
    TUNING.spawn.pickupSpawnZ,
  );
  followerRoot.visible = false;
  followerRoot.position.copy(root.position);

  const cageMaterial = createSurfaceMaterial({ color: 0xa9bdd5, roughness: 0.48, metalness: 0.52 });
  const baseMaterial = createSurfaceMaterial({ color: 0x2d3a4c, roughness: 0.7, metalness: 0.12 });
  const barGeometry = new THREE.BoxGeometry(0.06, TUNING.pickups.cageHeight, 0.06);
  const railGeometry = new THREE.BoxGeometry(TUNING.pickups.cageWidth, 0.08, 0.08);
  const floorGeometry = new THREE.BoxGeometry(TUNING.pickups.cageWidth, 0.08, TUNING.pickups.cageDepth);
  const ceilingGeometry = new THREE.BoxGeometry(TUNING.pickups.cageWidth, 0.08, TUNING.pickups.cageDepth);

  const barX = TUNING.pickups.cageWidth * 0.45;
  const barZ = TUNING.pickups.cageDepth * 0.42;
  for (const x of [-barX, 0, barX]) {
    for (const z of [-barZ, barZ]) {
      const bar = new THREE.Mesh(barGeometry, cageMaterial);
      bar.position.set(x, 0, z);
      bar.castShadow = true;
      bar.receiveShadow = true;
      attachOutline(bar, barGeometry);
      root.add(bar);
    }
  }

  for (const y of [-TUNING.pickups.cageHeight * 0.5, TUNING.pickups.cageHeight * 0.5]) {
    for (const z of [-barZ, barZ]) {
      const rail = new THREE.Mesh(railGeometry, cageMaterial);
      rail.position.set(0, y, z);
      rail.castShadow = true;
      rail.receiveShadow = true;
      attachOutline(rail, railGeometry);
      root.add(rail);
    }
  }

  const cageFloor = new THREE.Mesh(floorGeometry, baseMaterial);
  cageFloor.position.y = -TUNING.pickups.cageHeight * 0.5;
  cageFloor.castShadow = true;
  cageFloor.receiveShadow = true;
  attachOutline(cageFloor, floorGeometry);
  root.add(cageFloor);

  const cageTop = new THREE.Mesh(ceilingGeometry, cageMaterial);
  cageTop.position.y = TUNING.pickups.cageHeight * 0.5;
  cageTop.castShadow = true;
  cageTop.receiveShadow = true;
  attachOutline(cageTop, ceilingGeometry);
  root.add(cageTop);

  if (suspended) {
    const hangerGeometry = new THREE.BoxGeometry(0.05, TUNING.pickups.suspensionLength, 0.05);
    const hanger = new THREE.Mesh(hangerGeometry, cageMaterial);
    hanger.position.y = TUNING.pickups.cageHeight * 0.5 + TUNING.pickups.suspensionLength * 0.5;
    attachOutline(hanger, hangerGeometry);
    root.add(hanger);
  }

  const chickRig = createTinyChick({
    parent: root,
    attachOutline,
    createSurfaceMaterial,
    position: new THREE.Vector3(0, -TUNING.pickups.cageHeight * 0.16, 0),
    scale: TUNING.pickups.chickScale,
  });
  const rewardLabel = createPopupLabel(`+${TUNING.pickups.reward}`, {
    width: 512,
    height: 256,
    fillStyle: "#ffffff",
    strokeStyle: "#000000",
    font: "bold 148px Impact, Haettenschweiler, 'Arial Black', sans-serif",
  });
  rewardLabel.visible = false;
  rewardLabel.scale.set(2.4, 1.2, 1);
  rewardLabel.position.set(0.12, 1.2, 0.1);
  followerRoot.add(rewardLabel);

  const stars: Pickup["stars"] = [];
  const starGeometry = new THREE.IcosahedronGeometry(0.11, 0);
  for (let i = 0; i < TUNING.pickups.starCount; i += 1) {
    const starMaterial = new THREE.MeshStandardMaterial({
      color: 0xffe685,
      emissive: 0xffd24a,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.08,
      transparent: true,
      opacity: 0,
    });
    const star = new THREE.Mesh(starGeometry, starMaterial);
    star.visible = false;
    root.add(star);
    stars.push({
      mesh: star,
      velocity: new THREE.Vector3(
        (Math.random() * 2 - 1) * 2.6,
        2.2 + Math.random() * 2.1,
        (Math.random() * 2 - 1) * 1.8,
      ),
      hueOffset: Math.random(),
    });
  }

  scene.add(root);
  scene.add(followerRoot);
  pickups.add(createSceneEntity({
    mesh: root,
    followerRoot,
    reward: TUNING.pickups.reward,
    suspended,
    collected: false,
    collectTimer: 0,
    flapPhase: Math.random() * Math.PI * 2,
    chirpTimer: TUNING.pickups.chirpEveryMin + Math.random() * (TUNING.pickups.chirpEveryMax - TUNING.pickups.chirpEveryMin),
    chirpPulse: 0,
    chickRoot: chickRig.root,
    bodyRoot: chickRig.bodyRoot,
    leftWing: chickRig.leftWing,
    rightWing: chickRig.rightWing,
    head: chickRig.head,
    rewardLabel,
    stars,
  }, root, followerRoot));
};

export const spawnTarget = ({
  scene,
  targets,
  createSurfaceMaterial,
  attachOutline,
  floorHeight = TUNING.world.floorHeight,
}: SpawnTargetOptions): void => {
  const position = new THREE.Vector3(
    (Math.random() * 2 - 1) * TUNING.spawn.targetXRange,
    floorHeight + TUNING.targets.height * 0.5,
    TUNING.spawn.targetSpawnZ,
  );
  const targetGeometry = new THREE.BoxGeometry(TUNING.targets.width, TUNING.targets.height, TUNING.targets.depth);
  const mesh = createOutlinedMesh(
    { scene, attachOutline },
    {
      geometry: targetGeometry,
      material: createSurfaceMaterial({ color: 0xff715c, emissive: 0x8c2a1d, emissiveIntensity: 0.65 }),
      position,
      castShadow: true,
    },
  );
  createTargetEntity(targets, mesh, {
    width: TUNING.targets.width,
    height: TUNING.targets.height,
    depth: TUNING.targets.depth,
    baseX: position.x,
    moveAmplitude: TUNING.targets.moveAmplitude,
    moveSpeed: TUNING.targets.moveSpeed,
    motionPhase: Math.random() * Math.PI * 2,
    fromDoor: false,
  });
};

export const spawnDoorTargetAtPosition = ({
  scene,
  targets,
  createSurfaceMaterial,
  attachOutline,
  position,
}: SpawnTargetOptions & { position: THREE.Vector3 }): Target => {
  return spawnTargetAtPosition({
    scene,
    targets,
    createSurfaceMaterial,
    attachOutline,
    position,
    fromDoor: true,
  });
};

export const spawnTargetAtPosition = ({
  scene,
  targets,
  createSurfaceMaterial,
  attachOutline,
  position,
  fromDoor = false,
}: SpawnTargetOptions & { position: THREE.Vector3; fromDoor?: boolean }): Target => {
  const targetGeometry = new THREE.BoxGeometry(TUNING.targets.width, TUNING.targets.height, TUNING.targets.depth);
  const mesh = createOutlinedMesh(
    { scene, attachOutline },
    {
      geometry: targetGeometry,
      material: createSurfaceMaterial({ color: 0xff715c, emissive: 0x8c2a1d, emissiveIntensity: 0.65 }),
      position,
      castShadow: true,
    },
  );
  return createTargetEntity(targets, mesh, {
    width: TUNING.targets.width,
    height: TUNING.targets.height,
    depth: TUNING.targets.depth,
    baseX: position.x,
    moveAmplitude: fromDoor ? 0 : TUNING.targets.moveAmplitude,
    moveSpeed: fromDoor ? 0 : TUNING.targets.moveSpeed,
    motionPhase: fromDoor ? 0 : Math.random() * Math.PI * 2,
    fromDoor,
  });
};

export const spawnPlatform = ({
  scene,
  platforms,
  platformMat,
  attachOutline,
  corridorHalfWidth,
  floorHeight,
}: SpawnPlatformOptions): void => {
  const width = TUNING.spawn.platformWidthBase + Math.random() * TUNING.spawn.platformWidthRange;
  const depth = TUNING.spawn.platformDepthBase + Math.random() * TUNING.spawn.platformDepthRange;
  const height = TUNING.spawn.platformHeight;
  const y = floorHeight + height * 0.5;
  const x = (Math.random() * 2 - 1) * (corridorHalfWidth - width * 0.5 - TUNING.spawn.platformEdgePadding);

  const platformGeometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = createOutlinedMesh(
    { scene, attachOutline },
    {
      geometry: platformGeometry,
      material: platformMat,
      position: new THREE.Vector3(x, y, TUNING.spawn.platformSpawnZ),
      castShadow: true,
      receiveShadow: true,
    },
  );

  platforms.add(createSceneEntity({
    mesh,
    width,
    height,
    depth,
  }, mesh));
};

export const spawnBoss = ({
  scene,
  attachOutline,
  bosses,
  createSurfaceMaterial,
  corridorHalfWidth,
  floorHeight,
}: SpawnBossOptions): Boss => {
  const root = new THREE.Group();
  const bodyGeometry = new THREE.SphereGeometry(TUNING.boss.radius, 22, 18);
  const bodyMaterial = createSurfaceMaterial({
    color: 0x52b4ff,
    emissive: 0x0f3f7f,
    emissiveIntensity: 0.85,
    roughness: 0.38,
    metalness: 0.08,
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.castShadow = true;
  body.receiveShadow = true;
  attachOutline(body, bodyGeometry, 1.04);
  root.add(body);

  const glow = new THREE.Mesh(
    new THREE.RingGeometry(TUNING.boss.radius * 0.95, TUNING.boss.radius * 1.3, 32),
    new THREE.MeshBasicMaterial({
      color: 0xa8ebff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = -TUNING.boss.radius * 0.9;
  root.add(glow);

  const minX = -corridorHalfWidth + TUNING.boss.radius + TUNING.boss.lanePadding;
  const maxX = corridorHalfWidth - TUNING.boss.radius - TUNING.boss.lanePadding;
  const spawnX = THREE.MathUtils.randFloat(minX, maxX);
  root.position.set(spawnX, floorHeight + TUNING.boss.y, TUNING.boss.spawnZ);
  scene.add(root);

  return bosses.add(createSceneEntity({
    root,
    body,
    width: TUNING.boss.width,
    height: TUNING.boss.height,
    depth: TUNING.boss.depth,
    maxHealth: TUNING.boss.health,
    health: TUNING.boss.health,
    reward: TUNING.boss.reward,
    fireCooldown: THREE.MathUtils.randFloat(TUNING.boss.fireEveryMin * 0.6, TUNING.boss.fireEveryMax),
    moveTargetX: spawnX,
    moveSpeed: TUNING.boss.moveSpeed,
    approachSpeed: TUNING.boss.approachSpeed,
    jumpVelocity: TUNING.boss.jumpSpeed,
    verticalVelocity: 0,
    grounded: true,
    standoffZ: TUNING.boss.standoffZ,
    chargeCloseZ: TUNING.boss.chargeCloseZ,
    chargeCooldown: THREE.MathUtils.randFloat(TUNING.boss.chargeCooldownMin, TUNING.boss.chargeCooldownMax),
    chargeTimer: 0,
    charging: false,
    retreating: false,
  }, root));
};

export const spawnDoor = ({
  scene,
  attachOutline,
  doors,
  corridorHalfWidth,
  createSurfaceMaterial,
}: SpawnDoorOptions): void => {
  const side: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
  const root = new THREE.Group();
  const panelPivot = new THREE.Group();
  const frameMaterial = createSurfaceMaterial({ color: 0x7d8aa6, roughness: 0.62, metalness: 0.22 });
  const panelMaterial = createSurfaceMaterial({ color: 0x293447, roughness: 0.74, metalness: 0.08 });
  const indicatorMaterial = new THREE.MeshBasicMaterial({ color: 0x97f1ff, transparent: true, opacity: 0.8 });
  const panelGeometry = new THREE.BoxGeometry(TUNING.doors.width, TUNING.doors.height, TUNING.doors.depth);
  const jambWidth = TUNING.doors.width * 0.48;
  const jambOverhang = TUNING.doors.width * 0.18;
  const sideJambGeometry = new THREE.BoxGeometry(
    jambWidth,
    TUNING.doors.height,
    TUNING.doors.depth + jambOverhang,
  );
  const headerGeometry = new THREE.BoxGeometry(
    jambWidth,
    TUNING.doors.width * 1.15,
    TUNING.doors.depth + jambOverhang,
  );
  const indicatorGeometry = new THREE.BoxGeometry(
    TUNING.doors.width * 1.6,
    0.18,
    TUNING.doors.depth * 0.2,
  );

  root.position.set(
    side * (
      corridorHalfWidth +
      TUNING.world.wallOffset -
      TUNING.world.wallThickness * 0.5 +
      TUNING.doors.width * 0.5
    ),
    TUNING.doors.centerY,
    TUNING.doors.spawnZ,
  );

  const leftJamb = new THREE.Mesh(sideJambGeometry, frameMaterial);
  leftJamb.position.set(0, 0, -(TUNING.doors.depth + jambWidth) * 0.5);
  leftJamb.castShadow = true;
  leftJamb.receiveShadow = true;
  attachOutline(leftJamb, sideJambGeometry);
  root.add(leftJamb);

  const rightJamb = new THREE.Mesh(sideJambGeometry, frameMaterial);
  rightJamb.position.set(0, 0, (TUNING.doors.depth + jambWidth) * 0.5);
  rightJamb.castShadow = true;
  rightJamb.receiveShadow = true;
  attachOutline(rightJamb, sideJambGeometry);
  root.add(rightJamb);

  const header = new THREE.Mesh(headerGeometry, frameMaterial);
  header.position.set(0, TUNING.doors.height * 0.5 - headerGeometry.parameters.height * 0.5, 0);
  header.castShadow = true;
  header.receiveShadow = true;
  attachOutline(header, headerGeometry);
  root.add(header);

  panelPivot.position.set(0, 0, side === -1 ? TUNING.doors.depth * 0.5 : -TUNING.doors.depth * 0.5);
  root.add(panelPivot);

  const panel = new THREE.Mesh(panelGeometry, panelMaterial);
  panel.position.set(0, 0, side === -1 ? -TUNING.doors.depth * 0.5 : TUNING.doors.depth * 0.5);
  panel.castShadow = true;
  panel.receiveShadow = true;
  attachOutline(panel, panelGeometry);
  panelPivot.add(panel);

  const indicator = new THREE.Mesh(indicatorGeometry, indicatorMaterial);
  indicator.position.set(0, TUNING.doors.height * 0.36, 0);
  root.add(indicator);

  scene.add(root);

  doors.add(createSceneEntity({
    root,
    panelPivot,
    side,
    width: TUNING.doors.width,
    height: TUNING.doors.height,
    depth: TUNING.doors.depth,
    triggerZ: TUNING.doors.triggerZ,
    openAngle: TUNING.doors.openAngle,
    openProgress: 0,
    decisionMade: false,
    willOpen: false,
    revealedTarget: null,
    targetClosedX: side * (
      corridorHalfWidth +
      TUNING.world.wallOffset -
      TUNING.world.wallThickness * 0.5 +
      TUNING.doors.width * 1.8
    ),
    targetOpenX: side * (corridorHalfWidth - TUNING.doors.targetInsetX),
  }, root));
};

export const spawnPit = ({
  scene,
  pits,
  floorMat,
  pitWallMat,
  pitEdgeMat,
  corridorHalfWidth,
  floorHeight,
}: SpawnPitOptions): void => {
  const outerWidth = corridorHalfWidth * 2 + TUNING.spawn.pitWidthPadding;
  const depth = TUNING.spawn.pitDepthBase + Math.random() * TUNING.spawn.pitDepthRange;
  const root = new THREE.Group();
  root.position.set(0, 0, TUNING.spawn.pitSpawnZ);
  const pitTopY = floorHeight;
  const pitWallHeight = 2.9;
  const pitWallThickness = TUNING.world.wallThickness;
  const openingWidth = outerWidth - pitWallThickness * 2;

  const pitBottomMaterial = new THREE.MeshStandardMaterial({
    map: floorMat.map,
    color: 0x314055,
    roughness: 0.98,
    metalness: 0.02,
  });

  const pitBottom = new THREE.Mesh(
    new THREE.PlaneGeometry(openingWidth, depth),
    pitBottomMaterial,
  );
  pitBottom.rotation.x = -Math.PI / 2;
  pitBottom.position.set(0, pitTopY - pitWallHeight, 0);
  pitBottom.receiveShadow = true;
  root.add(pitBottom);

  const sideWallGeometry = new THREE.BoxGeometry(pitWallThickness, pitWallHeight, depth);
  const leftWall = new THREE.Mesh(sideWallGeometry, pitWallMat);
  leftWall.position.set(-(openingWidth * 0.5) - pitWallThickness * 0.5, pitTopY - pitWallHeight * 0.5, 0);
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeometry, pitWallMat);
  rightWall.position.set((openingWidth * 0.5) + pitWallThickness * 0.5, pitTopY - pitWallHeight * 0.5, 0);
  rightWall.receiveShadow = true;
  rightWall.castShadow = true;
  root.add(rightWall);

  const pitEdgeThickness = 0.35;
  const nearEdge = new THREE.Mesh(
    new THREE.BoxGeometry(openingWidth, pitWallHeight, pitEdgeThickness),
    pitEdgeMat,
  );
  nearEdge.position.set(0, pitTopY - pitWallHeight * 0.5, (depth * 0.5) - pitEdgeThickness * 0.5);
  nearEdge.receiveShadow = true;
  nearEdge.castShadow = true;
  root.add(nearEdge);

  const farEdge = new THREE.Mesh(
    new THREE.BoxGeometry(openingWidth, pitWallHeight, pitEdgeThickness),
    pitEdgeMat,
  );
  farEdge.position.set(0, pitTopY - pitWallHeight * 0.5, -(depth * 0.5) + pitEdgeThickness * 0.5);
  farEdge.receiveShadow = true;
  farEdge.castShadow = true;
  root.add(farEdge);

  scene.add(root);

  pits.add(createSceneEntity({
    root,
    width: openingWidth,
    depth,
  }, root));
};

export const shootProjectile = ({
  scene,
  attachOutline,
  projectiles,
  ammoSwarm,
  player,
  createSurfaceMaterial,
  floorHeight,
}: ShootProjectileOptions): void => {
  if (player.shootCooldown > 0 || ammoSwarm.length <= 0) {
    return;
  }

  const sourceOrb = ammoSwarm.shift();
  if (!sourceOrb) {
    return;
  }

  const sourcePosition = sourceOrb.mesh.position.clone();
  scene.remove(sourceOrb.mesh);
  scene.remove(sourceOrb.shadow);
  player.ammo -= 1;
  player.shootCooldown = TUNING.player.shootCooldown;

  const rig = createTinyChick({
    scene,
    attachOutline,
    createSurfaceMaterial,
    position: sourcePosition,
    scale: 0.72,
  });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(TUNING.projectile.shadowSize, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: TUNING.projectile.shadowOpacity }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(sourcePosition.x, floorHeight + 0.01, sourcePosition.z);
  scene.add(shadow);

  const targetPoint = new THREE.Vector3(
    player.pos.x,
    player.pos.y + player.height * TUNING.ammoSwarm.baseYRatio,
    player.pos.z - TUNING.projectile.targetDistance,
  );
  const velocity = targetPoint.sub(sourcePosition).normalize().multiplyScalar(TUNING.projectile.speed);

  projectiles.add(createSceneEntity({
    mesh: rig.root,
    shadow,
    velocity,
    bodyRoot: rig.bodyRoot,
    leftWing: rig.leftWing,
    rightWing: rig.rightWing,
    head: rig.head,
  }, rig.root, shadow));
};

export const shootBossKnife = ({
  scene,
  attachOutline,
  bossKnives,
  boss,
  player,
  createSurfaceMaterial,
  floorHeight,
}: ShootBossKnifeOptions): BossKnifeProjectile => {
  const root = new THREE.Group();
  const bladeGeometry = new THREE.BoxGeometry(
    TUNING.bossKnife.width,
    TUNING.bossKnife.height,
    TUNING.bossKnife.depth,
  );
  const blade = new THREE.Mesh(
    bladeGeometry,
    createSurfaceMaterial({ color: 0xd9e6f2, roughness: 0.22, metalness: 0.88 }),
  );
  blade.castShadow = true;
  blade.receiveShadow = true;
  attachOutline(blade, bladeGeometry, 1.08);
  root.add(blade);

  const handleGeometry = new THREE.BoxGeometry(0.28, 0.28, 0.48);
  const handle = new THREE.Mesh(
    handleGeometry,
    createSurfaceMaterial({ color: 0x3c2515, roughness: 0.82, metalness: 0.1 }),
  );
  handle.position.z = TUNING.bossKnife.depth * 0.5 - 0.18;
  handle.castShadow = true;
  attachOutline(handle, handleGeometry, 1.08);
  root.add(handle);

  const startPosition = new THREE.Vector3(
    boss.root.position.x,
    boss.root.position.y + TUNING.boss.height * 0.08,
    boss.root.position.z + TUNING.boss.depth * 0.32,
  );
  root.position.copy(startPosition);
  root.rotation.z = Math.PI * 0.18;
  scene.add(root);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(TUNING.bossKnife.shadowSize, 18),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: TUNING.bossKnife.shadowOpacity,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(startPosition.x, floorHeight + 0.01, startPosition.z);
  scene.add(shadow);

  const playerTarget = new THREE.Vector3(
    player.pos.x + THREE.MathUtils.randFloatSpread(0.45),
    player.pos.y + player.height * 0.62,
    player.pos.z,
  );
  const flatOffset = new THREE.Vector3(
    playerTarget.x - startPosition.x,
    0,
    playerTarget.z - startPosition.z,
  );
  const flatDistance = Math.max(0.001, flatOffset.length());
  const flatDirection = flatOffset.clone().normalize();
  const flightTime = flatDistance / TUNING.bossKnife.speed;
  const velocity = flatDirection.multiplyScalar(TUNING.bossKnife.speed);
  velocity.y = (playerTarget.y - startPosition.y + 0.5 * TUNING.bossKnife.gravity * flightTime * flightTime) / flightTime;

  return bossKnives.add(createSceneEntity({
    root,
    blade,
    handle,
    shadow,
    velocity,
    gravity: TUNING.bossKnife.gravity,
    spin: new THREE.Vector3(
      THREE.MathUtils.randFloat(8, 12),
      THREE.MathUtils.randFloat(-4, 4),
      THREE.MathUtils.randFloat(15, 21),
    ),
    width: TUNING.bossKnife.width,
    height: TUNING.bossKnife.height,
    depth: TUNING.bossKnife.depth,
  }, root, shadow));
};

export const spawnCoinPopup = ({
  scene,
  attachOutline,
  coinPopups,
  createSurfaceMaterial,
  player,
}: SpawnCoinPopupOptions): CoinPopup => {
  const root = new THREE.Group();
  root.position.set(player.pos.x, player.pos.y + player.height + 0.8, player.pos.z - 0.5);

  const coinGeometry = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 24);
  const coin = new THREE.Mesh(
    coinGeometry,
    createSurfaceMaterial({
      color: 0xffd24a,
      emissive: 0xa86500,
      emissiveIntensity: 0.7,
      roughness: 0.34,
      metalness: 0.62,
      transparent: true,
      opacity: 1,
    }),
  );
  coin.rotation.z = Math.PI / 2;
  coin.castShadow = true;
  attachOutline(coin, coinGeometry, 1.08);
  root.add(coin);

  const label = createPopupLabel("+1 COIN", {
    fillStyle: "#ffe88b",
    strokeStyle: "#412300",
    font: "bold 108px Impact, Haettenschweiler, 'Arial Black', sans-serif",
  });
  label.position.set(0, 0.9, 0);
  label.scale.set(2.2, 1.1, 1);
  root.add(label);

  scene.add(root);

  return coinPopups.add(createSceneEntity({
    root,
    coin,
    label,
    life: 0,
    duration: TUNING.coins.popupDuration,
    riseSpeed: TUNING.coins.popupRiseSpeed,
  }, root));
};
