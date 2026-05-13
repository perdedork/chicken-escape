import * as THREE from "three";

export type SceneEntity = {
  active: boolean;
  cleanup(scene: THREE.Scene): void;
};

export type Pickup = SceneEntity & {
  mesh: THREE.Group;
  followerRoot: THREE.Group;
  reward: number;
  suspended: boolean;
  collected: boolean;
  collectTimer: number;
  flapPhase: number;
  chirpTimer: number;
  chirpPulse: number;
  chickRoot: THREE.Group;
  bodyRoot: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  head: THREE.Group;
  rewardLabel: THREE.Sprite;
  stars: Array<{
    mesh: THREE.Mesh;
    velocity: THREE.Vector3;
    hueOffset: number;
  }>;
};

export type Target = SceneEntity & {
  mesh: THREE.Mesh;
  reward: number;
  width: number;
  height: number;
  depth: number;
  baseX: number;
  moveAmplitude: number;
  moveSpeed: number;
  motionPhase: number;
  fromDoor: boolean;
};

export type Boss = SceneEntity & {
  root: THREE.Group;
  body: THREE.Mesh;
  width: number;
  height: number;
  depth: number;
  maxHealth: number;
  health: number;
  reward: number;
  fireCooldown: number;
  moveTargetX: number;
  moveSpeed: number;
  approachSpeed: number;
  jumpVelocity: number;
  verticalVelocity: number;
  grounded: boolean;
  standoffZ: number;
  chargeCloseZ: number;
  chargeCooldown: number;
  chargeTimer: number;
  charging: boolean;
  retreating: boolean;
};

export type Door = SceneEntity & {
  root: THREE.Group;
  panelPivot: THREE.Group;
  side: -1 | 1;
  width: number;
  height: number;
  depth: number;
  triggerZ: number;
  openAngle: number;
  openProgress: number;
  decisionMade: boolean;
  willOpen: boolean;
  revealedTarget: Target | null;
  targetClosedX: number;
  targetOpenX: number;
};

export type Pit = SceneEntity & {
  root: THREE.Group;
  width: number;
  depth: number;
};

export type Projectile = SceneEntity & {
  mesh: THREE.Group;
  shadow: THREE.Mesh;
  velocity: THREE.Vector3;
  bodyRoot: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  head: THREE.Group;
};

export type BossKnifeProjectile = SceneEntity & {
  root: THREE.Group;
  blade: THREE.Mesh;
  handle: THREE.Mesh;
  shadow: THREE.Mesh;
  velocity: THREE.Vector3;
  gravity: number;
  spin: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
};

export type Platform = SceneEntity & {
  mesh: THREE.Mesh;
  width: number;
  height: number;
  depth: number;
};

export type CoinPopup = SceneEntity & {
  root: THREE.Group;
  coin: THREE.Mesh;
  label: THREE.Sprite;
  life: number;
  duration: number;
  riseSpeed: number;
};

export type Aabb = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

export type AmmoOrb = {
  mesh: THREE.Group;
  shadow: THREE.Mesh;
  phase: number;
  bodyRoot: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  head: THREE.Group;
};

export type CeilingLight = {
  stem: THREE.Mesh;
  fixture: THREE.Mesh;
  glow: THREE.Mesh;
  light: THREE.PointLight;
};

export type MaterialShader = Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0];

export type MaterialFactory = (params: THREE.MeshStandardMaterialParameters) => THREE.Material;

export type OutlineAttacher = (
  target: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  outlineScale?: number,
) => void;

export type PlayerState = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
  moveSpeed: number;
  jumpSpeed: number;
  wallJumpPush: number;
  gravity: number;
  maxFall: number;
  grounded: boolean;
  touchingLeftWall: boolean;
  touchingRightWall: boolean;
  canFloat: boolean;
  floatTimer: number;
  floatDuration: number;
  ammo: number;
  maxAmmo: number;
  shootCooldown: number;
  wallJumpBoostVelocity: number;
  wallJumpBoostTimer: number;
  wallFlipActive: boolean;
  wallFlipTimer: number;
  wallFlipDirection: number;
  maxHits: number;
};
