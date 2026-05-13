import * as THREE from "three";

import type { MaterialFactory, OutlineAttacher } from "../types.js";

export type TinyChickRig = {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  head: THREE.Group;
};

type CreateTinyChickOptions = {
  scene?: THREE.Scene;
  parent?: THREE.Object3D;
  attachOutline: OutlineAttacher;
  createSurfaceMaterial: MaterialFactory;
  position: THREE.Vector3;
  scale: number;
};

const addOutlinedMesh = (
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  attachOutline: OutlineAttacher,
  castShadow = true,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = castShadow;
  attachOutline(mesh, geometry);
  parent.add(mesh);
  return mesh;
};

export const createTinyChick = ({
  scene,
  parent,
  attachOutline,
  createSurfaceMaterial,
  position,
  scale,
}: CreateTinyChickOptions): TinyChickRig => {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  const leftWing = new THREE.Group();
  const rightWing = new THREE.Group();
  const head = new THREE.Group();

  const featherMaterial = createSurfaceMaterial({ color: 0xffef82, emissive: 0x7b6720, emissiveIntensity: 0.26 });
  const wingMaterial = createSurfaceMaterial({ color: 0xffe46a, emissive: 0x735d1c, emissiveIntensity: 0.22 });
  const beakMaterial = createSurfaceMaterial({ color: 0xf4a52f, emissive: 0x7b4311, emissiveIntensity: 0.22 });
  const eyeMaterial = createSurfaceMaterial({ color: 0x111111, emissive: 0x000000, emissiveIntensity: 0 });

  root.position.copy(position);
  root.scale.setScalar(scale);
  root.rotation.y = Math.PI;
  if (parent) {
    parent.add(root);
  } else if (scene) {
    scene.add(root);
  } else {
    throw new Error("createTinyChick requires either a scene or a parent");
  }
  root.add(bodyRoot);

  const bodyGeometry = new THREE.SphereGeometry(0.26, 14, 12);
  const body = addOutlinedMesh(bodyRoot, bodyGeometry, featherMaterial, attachOutline);
  body.scale.set(1.18, 1.0, 1.34);

  const headGeometry = new THREE.SphereGeometry(0.14, 12, 10);
  addOutlinedMesh(head, headGeometry, featherMaterial, attachOutline);
  head.position.set(0, 0.18, 0.25);
  bodyRoot.add(head);

  const beakGeometry = new THREE.ConeGeometry(0.05, 0.16, 4);
  const beak = addOutlinedMesh(head, beakGeometry, beakMaterial, attachOutline);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.03, 0.13);

  const eyeGeometry = new THREE.SphereGeometry(0.022, 8, 8);
  for (const offset of [-0.075, 0.075]) {
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.position.set(offset, 0.03, 0.11);
    head.add(eye);
  }

  leftWing.position.set(0.22, 0.02, 0);
  rightWing.position.set(-0.22, 0.02, 0);
  bodyRoot.add(leftWing);
  bodyRoot.add(rightWing);

  const wingGeometry = new THREE.BoxGeometry(0.1, 0.3, 0.34);
  const leftWingMesh = addOutlinedMesh(leftWing, wingGeometry, wingMaterial, attachOutline);
  leftWingMesh.position.y = -0.08;
  leftWingMesh.rotation.z = -0.18;

  const rightWingMesh = leftWingMesh.clone();
  rightWingMesh.rotation.z = 0.18;
  rightWing.add(rightWingMesh);

  return { root, bodyRoot, leftWing, rightWing, head };
};

export const animateTinyChickHover = (rig: TinyChickRig, elapsedTime: number, flapSpeed: number): void => {
  const flap = Math.sin(elapsedTime * flapSpeed);
  rig.bodyRoot.position.y = Math.max(0, flap) * 0.03;
  rig.bodyRoot.rotation.x = -0.06;
  rig.head.rotation.x = 0.08;
  rig.leftWing.rotation.z = 0.95 + flap * 0.55;
  rig.rightWing.rotation.z = -0.95 - flap * 0.55;
  rig.leftWing.rotation.x = 0.2;
  rig.rightWing.rotation.x = 0.2;
};

export const animateTinyChickFlight = (rig: TinyChickRig, velocity: THREE.Vector3): void => {
  const forwardSpeed = Math.max(0.001, Math.hypot(velocity.x, velocity.z));
  rig.bodyRoot.position.y = 0;
  rig.bodyRoot.rotation.x = -0.04;
  rig.head.rotation.x = -0.1;
  rig.leftWing.rotation.z = 0.16;
  rig.rightWing.rotation.z = -0.16;
  rig.leftWing.rotation.x = -0.42;
  rig.rightWing.rotation.x = -0.42;
  rig.root.rotation.x = Math.atan2(velocity.y, forwardSpeed) * 0.7;
  rig.root.rotation.z = THREE.MathUtils.clamp(-velocity.x * 0.025, -0.35, 0.35);
};
