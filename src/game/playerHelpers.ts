import * as THREE from "three";

import { TUNING } from "../config.js";
import type { Aabb, AmmoOrb, CeilingLight, Pit, Platform, PlayerState, OutlineAttacher } from "../types.js";
import type { MaterialFactory } from "../types.js";
import type { EnvironmentController } from "./EnvironmentController.js";
import { animateTinyChickHover, createTinyChick } from "./chickHelpers.js";
import { SceneEntityCollection } from "./SceneEntityCollection.js";

export type RunSurface = {
  mesh: THREE.Mesh;
  width: number;
  height: number;
  depth: number;
  active: boolean;
};

type PositionedTrackEntity = {
  active: boolean;
  depth: number;
  mesh?: THREE.Mesh;
  root?: THREE.Group;
};

type ResolveSurfaceSideCollisionsOptions = {
  player: PlayerState;
  previousX: number;
  floorHeight: number;
  surfaces: Iterable<RunSurface>;
};

type SetAmmoOptions = {
  ammoSwarm: AmmoOrb[];
  attachOutline: OutlineAttacher;
  floorHeight: number;
  player: PlayerState;
  scene: THREE.Scene;
  createSurfaceMaterial: MaterialFactory;
};

type UpdateAmmoSwarmOptions = {
  ammoSwarm: AmmoOrb[];
  dt: number;
  elapsedTime: number;
  floorHeight: number;
  player: PlayerState;
};

export const rangesOverlap = (aMin: number, aMax: number, bMin: number, bMax: number): boolean => {
  return aMin <= bMax && aMax >= bMin;
};

export const getPlayerAabbAt = (player: PlayerState, x: number, y: number, z: number): Aabb => {
  return {
    minX: x - player.width * 0.5,
    maxX: x + player.width * 0.5,
    minY: y,
    maxY: y + player.height,
    minZ: z - player.depth * 0.5,
    maxZ: z + player.depth * 0.5,
  };
};

export const getRunSurfaceAabb = (surface: RunSurface): Aabb => {
  const p = surface.mesh.position;
  return {
    minX: p.x - surface.width * 0.5,
    maxX: p.x + surface.width * 0.5,
    minY: p.y - surface.height * 0.5,
    maxY: p.y + surface.height * 0.5,
    minZ: p.z - surface.depth * 0.5,
    maxZ: p.z + surface.depth * 0.5,
  };
};

export const getCeilingLightSurface = (ceilingLight: CeilingLight): RunSurface => {
  return {
    mesh: ceilingLight.fixture,
    width: TUNING.ceilingLight.width,
    height: TUNING.ceilingLight.height,
    depth: TUNING.ceilingLight.length,
    active: true,
  };
};

export const getRunSurfaces = (
  platforms: SceneEntityCollection<Platform>,
  environment: EnvironmentController,
): RunSurface[] => {
  return [...platforms.activeItems(), ...environment.getCeilingLights().map(getCeilingLightSurface)];
};

const getTrackEntityPosition = (entity: PositionedTrackEntity): THREE.Vector3 => {
  if (entity.mesh) {
    return entity.mesh.position;
  }

  if (!entity.root) {
    throw new Error("Track entity is missing a position source");
  }

  return entity.root.position;
};

export const advanceTrackEntity = (
  entity: PositionedTrackEntity,
  worldSpeed: number,
  dt: number,
  frontCullZ: number,
): void => {
  const position = getTrackEntityPosition(entity);
  position.z += worldSpeed * dt;
  if (position.z - entity.depth * 0.5 > frontCullZ) {
    entity.active = false;
  }
};

export const resetPlayerLandingState = (player: PlayerState, landingY: number): void => {
  player.pos.y = landingY;
  player.vel.y = 0;
  player.grounded = true;
  player.canFloat = true;
  player.floatTimer = 0;
  player.wallFlipActive = false;
  player.wallFlipTimer = 0;
  player.wallJumpBoostTimer = 0;
};

const crashDownFromSideHit = (player: PlayerState): void => {
  player.vel.y = Math.min(player.vel.y, TUNING.collision.crashVelocity);
  player.canFloat = false;
  player.floatTimer = player.floatDuration;
  player.grounded = false;
};

export const resolveSurfaceSideCollisions = ({
  player,
  previousX,
  floorHeight,
  surfaces,
}: ResolveSurfaceSideCollisionsOptions): void => {
  const playerAabb = getPlayerAabbAt(player, player.pos.x, player.pos.y, player.pos.z);
  for (const surface of surfaces) {
    if (!surface.active) continue;

    const surfaceAabb = getRunSurfaceAabb(surface);
    const overlapsY = rangesOverlap(
      playerAabb.minY,
      playerAabb.maxY,
      surfaceAabb.minY + TUNING.collision.sideInsetBottom,
      surfaceAabb.maxY - TUNING.collision.sideInsetTop,
    );
    const overlapsZ = rangesOverlap(playerAabb.minZ, playerAabb.maxZ, surfaceAabb.minZ, surfaceAabb.maxZ);
    const overlapsX = rangesOverlap(playerAabb.minX, playerAabb.maxX, surfaceAabb.minX, surfaceAabb.maxX);
    if (!overlapsY || !overlapsZ || !overlapsX) continue;

    const movingRight = player.pos.x > previousX + TUNING.collision.moveEpsilon;
    const movingLeft = player.pos.x < previousX - TUNING.collision.moveEpsilon;

    if (movingRight) {
      player.pos.x = surfaceAabb.minX - player.width * 0.5 - TUNING.collision.sideEpsilon;
    } else if (movingLeft) {
      player.pos.x = surfaceAabb.maxX + player.width * 0.5 + TUNING.collision.sideEpsilon;
    } else {
      const leftPush = Math.abs(player.pos.x - surfaceAabb.minX);
      const rightPush = Math.abs(player.pos.x - surfaceAabb.maxX);
      player.pos.x =
        leftPush < rightPush
          ? surfaceAabb.minX - player.width * 0.5 - TUNING.collision.sideEpsilon
          : surfaceAabb.maxX + player.width * 0.5 + TUNING.collision.sideEpsilon;
    }

    player.vel.x = 0;
    if (!player.grounded && player.pos.y > floorHeight + TUNING.collision.crashMinY) {
      crashDownFromSideHit(player);
    }
    return;
  }
};

export const playerOverPit = (
  player: PlayerState,
  pits: SceneEntityCollection<Pit>,
): boolean => {
  const playerAabb = getPlayerAabbAt(player, player.pos.x, player.pos.y, player.pos.z);
  for (const pit of pits.activeItems()) {
    const pitMinX = pit.root.position.x - pit.width * 0.5;
    const pitMaxX = pit.root.position.x + pit.width * 0.5;
    const pitMinZ = pit.root.position.z - pit.depth * 0.5;
    const pitMaxZ = pit.root.position.z + pit.depth * 0.5;
    const overlapsXZ =
      rangesOverlap(playerAabb.minX, playerAabb.maxX, pitMinX, pitMaxX) &&
      rangesOverlap(playerAabb.minZ, playerAabb.maxZ, pitMinZ, pitMaxZ);

    if (overlapsXZ) {
      return true;
    }
  }

  return false;
};

export const tryJump = (player: PlayerState, horizontalIntent: number): void => {
  if (player.grounded) {
    player.vel.y = player.jumpSpeed;
    player.grounded = false;
    player.canFloat = true;
    player.wallFlipActive = false;
    player.wallFlipTimer = 0;
    player.wallJumpBoostTimer = 0;
    return;
  }

  if (player.touchingLeftWall) {
    const jumpingAway = horizontalIntent >= 0;
    player.vel.y = player.jumpSpeed * TUNING.player.wallJumpYMultiplier;
    player.wallJumpBoostVelocity = jumpingAway
      ? player.wallJumpPush
      : player.wallJumpPush * TUNING.player.wallJumpArcXMultiplier;
    player.wallJumpBoostTimer = TUNING.player.wallJumpBoostDuration;
    player.wallFlipActive = jumpingAway;
    player.wallFlipTimer = jumpingAway ? TUNING.player.wallFlipDuration : 0;
    player.wallFlipDirection = 1;
    player.canFloat = !jumpingAway;
    return;
  }

  if (player.touchingRightWall) {
    const jumpingAway = horizontalIntent <= 0;
    player.vel.y = player.jumpSpeed * TUNING.player.wallJumpYMultiplier;
    player.wallJumpBoostVelocity = jumpingAway
      ? -player.wallJumpPush
      : -player.wallJumpPush * TUNING.player.wallJumpArcXMultiplier;
    player.wallJumpBoostTimer = TUNING.player.wallJumpBoostDuration;
    player.wallFlipActive = jumpingAway;
    player.wallFlipTimer = jumpingAway ? TUNING.player.wallFlipDuration : 0;
    player.wallFlipDirection = -1;
    player.canFloat = !jumpingAway;
  }
};

export const setAmmo = ({
  ammoSwarm,
  attachOutline,
  floorHeight,
  player,
  scene,
  createSurfaceMaterial,
}: SetAmmoOptions, nextAmmo: number): void => {
  const targetAmmo = Math.max(0, Math.min(Math.floor(nextAmmo), player.maxAmmo));

  while (player.ammo < targetAmmo) {
    const orbitIndex = ammoSwarm.length;
    const rig = createTinyChick({
      scene,
      attachOutline,
      createSurfaceMaterial,
      position: new THREE.Vector3(
        player.pos.x,
        player.pos.y + player.height * TUNING.ammoSwarm.baseYRatio,
        player.pos.z + TUNING.ammoSwarm.initialZ + orbitIndex * TUNING.ammoSwarm.initialZSpacing,
      ),
      scale: 0.576,
    });

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(TUNING.ammoSwarm.shadowSize, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: TUNING.ammoSwarm.shadowOpacity }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(rig.root.position.x, floorHeight + 0.01, rig.root.position.z);
    scene.add(shadow);

    ammoSwarm.push({
      mesh: rig.root,
      shadow,
      phase: Math.random() * Math.PI * 2,
      bodyRoot: rig.bodyRoot,
      leftWing: rig.leftWing,
      rightWing: rig.rightWing,
      head: rig.head,
    });
    player.ammo += 1;
  }

  while (player.ammo > targetAmmo && ammoSwarm.length > 0) {
    const orb = ammoSwarm.pop();
    if (!orb) break;
    scene.remove(orb.mesh);
    scene.remove(orb.shadow);
    player.ammo -= 1;
  }
};

export const updateAmmoSwarm = ({
  ammoSwarm,
  dt,
  elapsedTime,
  floorHeight,
  player,
}: UpdateAmmoSwarmOptions): void => {
  const baseY = player.pos.y + player.height * TUNING.ammoSwarm.baseYRatio;

  for (let i = 0; i < ammoSwarm.length; i += 1) {
    const orb = ammoSwarm[i];
    const wave = elapsedTime * TUNING.ammoSwarm.waveSpeed + orb.phase + i * TUNING.ammoSwarm.phaseStep;
    const leadTarget =
      i === 0
        ? new THREE.Vector3(
            player.pos.x + Math.sin(wave) * (TUNING.ammoSwarm.xAmplitudeBase + i * TUNING.ammoSwarm.xAmplitudeStep),
            baseY + Math.cos(wave * TUNING.ammoSwarm.yFrequency) * TUNING.ammoSwarm.yAmplitude,
            player.pos.z + TUNING.ammoSwarm.baseZ + i * TUNING.ammoSwarm.zSpacing,
          )
        : ammoSwarm[i - 1].mesh.position.clone().add(new THREE.Vector3(0, 0, TUNING.ammoSwarm.zSpacing));
    const target = leadTarget.add(
      new THREE.Vector3(
        Math.sin(wave) * TUNING.ammoSwarm.xAmplitudeStep,
        Math.cos(wave * TUNING.ammoSwarm.yFrequency) * (TUNING.ammoSwarm.yAmplitude * 0.35),
        0,
      ),
    );
    const lerpFactor = 1 - Math.exp(-(TUNING.ammoSwarm.lerpSpeed / (1 + i * 0.22)) * dt);
    orb.mesh.position.lerp(target, lerpFactor);
    animateTinyChickHover(
      {
        root: orb.mesh,
        bodyRoot: orb.bodyRoot,
        leftWing: orb.leftWing,
        rightWing: orb.rightWing,
        head: orb.head,
      },
      elapsedTime + i * 0.12,
      28,
    );
    orb.shadow.position.set(orb.mesh.position.x, floorHeight + 0.01, orb.mesh.position.z);
    const orbHeight = Math.max(0, orb.mesh.position.y - floorHeight);
    (orb.shadow.material as THREE.MeshBasicMaterial).opacity =
      TUNING.ammoSwarm.shadowOpacity / (1 + orbHeight * 0.7);
  }
};
