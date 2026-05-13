import * as THREE from "three";

import { MAX_CEILING_LIGHTS, MAX_PIT_CUTOUTS, TUNING } from "../config.js";
import type { MaterialFactory, MaterialShader, OutlineAttacher } from "../types.js";

type CreateRenderAssetsOptions = {
  corridorHalfWidth: number;
  segmentLength: number;
  onFloorShaderCompile: (shader: MaterialShader) => void;
};

type EnvironmentAssets = {
  floorMat: THREE.MeshStandardMaterial;
  wallMat: THREE.Material;
  wallGeometry: THREE.BoxGeometry;
  rightWallTiledGeometry: THREE.BoxGeometry;
  rightWallTopGeometry: THREE.BoxGeometry;
  rightWallMat: THREE.MeshPhongMaterial;
  rightWallTopMat: THREE.MeshPhongMaterial;
  corridorHalfWidth: number;
  segmentLength: number;
};

export type RenderAssets = {
  attachOutline: OutlineAttacher;
  createSurfaceMaterial: MaterialFactory;
  environmentAssets: EnvironmentAssets;
  floorMat: THREE.MeshStandardMaterial;
  platformMat: THREE.Material;
  pitWallMat: THREE.MeshStandardMaterial;
  pitEdgeMat: THREE.MeshStandardMaterial;
};

const createToonGradientMap = (steps: number): THREE.DataTexture => {
  const colors = new Uint8Array(steps);
  for (let i = 0; i < steps; i += 1) {
    colors[i] = Math.round((i / Math.max(1, steps - 1)) * 255);
  }

  const gradient = new THREE.DataTexture(colors, steps, 1, THREE.RedFormat);
  gradient.colorSpace = THREE.NoColorSpace;
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
};

const createSubTexture = (
  source: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
  colorSpace: THREE.ColorSpace,
): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(width));
  canvas.height = Math.max(1, Math.floor(height));

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to create texture canvas context");
  }

  context.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(TUNING.floorTexture.repeatX, TUNING.floorTexture.repeatY);
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
};

export const createRenderAssets = ({
  corridorHalfWidth,
  segmentLength,
  onFloorShaderCompile,
}: CreateRenderAssetsOptions): RenderAssets => {
  const textureLoader = new THREE.TextureLoader();
  const toonGradientMap = createToonGradientMap(TUNING.visual.toonSteps);
  const outlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.BackSide,
  });

  const createSurfaceMaterial: MaterialFactory = (params) => {
    if (TUNING.visual.useToonShading) {
      return new THREE.MeshToonMaterial({
        ...params,
        gradientMap: toonGradientMap,
      });
    }

    return new THREE.MeshStandardMaterial(params);
  };

  const attachOutline: OutlineAttacher = (
    target,
    geometry,
    outlineScale = TUNING.visual.outlineScale,
  ): void => {
    const outline = new THREE.Mesh(geometry, outlineMaterial);
    outline.scale.setScalar(outlineScale);
    outline.renderOrder = -1;
    target.add(outline);
  };

  const rightWallTopHeight = TUNING.world.wallHeight * (1 - TUNING.world.rightWallTiledHeightRatio);
  const rightWallTopRepeatX = (segmentLength / rightWallTopHeight) * TUNING.rightWallTopTexture.repeatX;

  const rightWallTopAlbedoMap = textureLoader.load("resources/materials/window_top/window_frame_albedo_rgba.png");
  rightWallTopAlbedoMap.wrapS = THREE.RepeatWrapping;
  rightWallTopAlbedoMap.wrapT = THREE.RepeatWrapping;
  rightWallTopAlbedoMap.repeat.set(rightWallTopRepeatX, TUNING.rightWallTopTexture.repeatY);
  rightWallTopAlbedoMap.colorSpace = THREE.SRGBColorSpace;

  const floorMat = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    metalness: 0.02,
  });

  const applyFloorShaderPatch = (material: THREE.MeshStandardMaterial) => {
    material.onBeforeCompile = (shader) => {
      onFloorShaderCompile(shader);
      shader.uniforms.uPitX = { value: new Float32Array(MAX_PIT_CUTOUTS) };
      shader.uniforms.uPitZ = { value: new Float32Array(MAX_PIT_CUTOUTS) };
      shader.uniforms.uPitHalfWidth = { value: new Float32Array(MAX_PIT_CUTOUTS) };
      shader.uniforms.uPitHalfDepth = { value: new Float32Array(MAX_PIT_CUTOUTS) };
      shader.uniforms.uPitCount = { value: 0 };
      const pitCutoutBlock = `for ( int i = 0; i < ${MAX_PIT_CUTOUTS}; i ++ ) {
  if ( i >= uPitCount ) continue;
  bool insidePitX = abs( vRunnerWorldPos.x - uPitX[ i ] ) <= uPitHalfWidth[ i ];
  bool insidePitZ = abs( vRunnerWorldPos.z - uPitZ[ i ] ) <= uPitHalfDepth[ i ];
  if ( insidePitX && insidePitZ ) {
    discard;
  }
}`;

      shader.vertexShader =
        "varying vec3 vRunnerWorldPos;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\n  vRunnerWorldPos = worldPosition.xyz;",
        );

      shader.fragmentShader =
        `varying vec3 vRunnerWorldPos;
uniform float uPitX[${MAX_PIT_CUTOUTS}];
uniform float uPitZ[${MAX_PIT_CUTOUTS}];
uniform float uPitHalfWidth[${MAX_PIT_CUTOUTS}];
uniform float uPitHalfDepth[${MAX_PIT_CUTOUTS}];
uniform int uPitCount;
` + shader.fragmentShader;

      shader.uniforms.uRunnerTime = { value: 0 };
      shader.uniforms.uCeilingLightZ = { value: new Float32Array(MAX_CEILING_LIGHTS) };
      shader.uniforms.uCeilingLightCount = { value: 0 };
      shader.uniforms.uWindowAlphaMap = { value: rightWallTopAlbedoMap };
      shader.uniforms.uWindowWallX = { value: corridorHalfWidth + TUNING.world.wallOffset };
      shader.uniforms.uWindowRepeatX = { value: rightWallTopRepeatX };
      shader.uniforms.uWindowProjectionWidth = { value: TUNING.rightWallTopTexture.projectionWidth };
      shader.uniforms.uWindowProjectionStrength = { value: TUNING.rightWallTopTexture.projectionStrength };
      shader.uniforms.uWindowProjectionFalloff = { value: TUNING.rightWallTopTexture.projectionFalloff };
      shader.uniforms.uFloorBrightness = { value: TUNING.lighting.floorBrightness };
      shader.uniforms.uPackedLightStrength = { value: TUNING.floorShader.packedLightStrength };
      shader.uniforms.uPackedHeightStrength = { value: TUNING.floorShader.packedHeightStrength };
      shader.uniforms.uStripXFalloff = { value: TUNING.floorShader.stripXFalloff };
      shader.uniforms.uStripZFalloff = { value: TUNING.floorShader.stripZFalloff };
      shader.uniforms.uStripBase = { value: TUNING.floorShader.stripBase };
      shader.uniforms.uStripWaveAmplitude = { value: TUNING.floorShader.stripWaveAmplitude };
      shader.uniforms.uWaveFrequency = { value: TUNING.floorShader.waveFrequency };
      shader.uniforms.uWaveSpeed = { value: TUNING.floorShader.waveSpeed };

      shader.fragmentShader =
        `uniform float uRunnerTime;
uniform float uCeilingLightZ[${MAX_CEILING_LIGHTS}];
uniform int uCeilingLightCount;
uniform sampler2D uWindowAlphaMap;
uniform float uWindowWallX;
uniform float uWindowRepeatX;
uniform float uWindowProjectionWidth;
uniform float uWindowProjectionStrength;
uniform float uWindowProjectionFalloff;
uniform float uFloorBrightness;
uniform float uPackedLightStrength;
uniform float uPackedHeightStrength;
uniform float uStripXFalloff;
uniform float uStripZFalloff;
uniform float uStripBase;
uniform float uStripWaveAmplitude;
uniform float uWaveFrequency;
uniform float uWaveSpeed;
` +
        shader.fragmentShader.replace(
          "vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;",
          `${pitCutoutBlock}
float packedHeight = 0.5;
#ifdef USE_BUMPMAP
  packedHeight = texture2D( bumpMap, vBumpMapUv ).r;
#endif
float packedLight = 0.5;
#ifdef USE_LIGHTMAP
  packedLight = texture2D( lightMap, vLightMapUv ).r;
#endif
float stripInfluence = 0.0;
for ( int i = 0; i < ${MAX_CEILING_LIGHTS}; i ++ ) {
  if ( i >= uCeilingLightCount ) continue;
  float dz = vRunnerWorldPos.z - uCeilingLightZ[ i ];
  float dx = vRunnerWorldPos.x;
  float band = exp( -(dx * dx) * uStripXFalloff - (dz * dz) * uStripZFalloff );
  stripInfluence = max( stripInfluence, band );
}
float packedBlend = packedLight * uPackedLightStrength + packedHeight * uPackedHeightStrength;
float wave = 0.5 + 0.5 * sin( vRunnerWorldPos.z * uWaveFrequency - uRunnerTime * uWaveSpeed + packedHeight * 6.2831853 );
float dynamicGlow = stripInfluence * (uStripBase + uStripWaveAmplitude * wave) * (0.35 + 0.65 * packedBlend);
vec3 runnerGlowColor = vec3(0.62, 0.82, 1.0) * dynamicGlow;
float windowDistance = max( 0.0, uWindowWallX - vRunnerWorldPos.x );
vec2 windowProjUv = vec2( fract( (-vRunnerWorldPos.z / ${segmentLength.toFixed(1)}) * uWindowRepeatX ), clamp( windowDistance / uWindowProjectionWidth, 0.0, 1.0 ) );
float windowAlpha = texture2D( uWindowAlphaMap, windowProjUv ).a;
float windowMask = ( 1.0 - windowAlpha ) * exp( -(windowDistance * windowDistance) * uWindowProjectionFalloff );
vec3 windowProjectionColor = vec3( 1.0, 0.97, 0.91 ) * windowMask * uWindowProjectionStrength;
vec3 baseLight = ( totalDiffuse + totalSpecular ) * uFloorBrightness + totalEmissiveRadiance + runnerGlowColor + windowProjectionColor;
vec3 outgoingLight = ${
  TUNING.visual.useToonShading
    ? `floor( baseLight * float(${TUNING.visual.toonSteps}) ) / float(${TUNING.visual.toonSteps})`
    : "baseLight"
};`,
        );
    };

    material.needsUpdate = true;
  };

  const configureFloorMaterial = (
    material: THREE.MeshStandardMaterial,
    colorMap: THREE.Texture | null,
    packedHeightMap: THREE.Texture | null,
    packedLightMap: THREE.Texture | null,
  ): void => {
    material.map = colorMap;
    material.bumpMap = packedHeightMap;
    material.lightMap = packedLightMap;
    material.bumpScale = TUNING.floorTexture.bumpScale;
    material.lightMapIntensity = TUNING.floorTexture.lightMapIntensity;
    applyFloorShaderPatch(material);
  };

  const floorAtlasTexture = textureLoader.load("resources/materials/floor_brick/floor_brick.jpg", (loadedTexture) => {
    const image = loadedTexture.image;
    if (!image || typeof image.width !== "number" || typeof image.height !== "number") {
      return;
    }

    const atlasWidth = image.width;
    const atlasHeight = image.height;
    const colorWidth = atlasWidth * (2 / 3);
    const packedWidth = atlasWidth - colorWidth;
    const packedHalfHeight = atlasHeight * 0.5;

    const floorColorMap = createSubTexture(
      image,
      0,
      0,
      colorWidth,
      atlasHeight,
      THREE.SRGBColorSpace,
    );

    const floorHeightMap = createSubTexture(
      image,
      colorWidth,
      0,
      packedWidth,
      packedHalfHeight,
      THREE.NoColorSpace,
    );

    const floorLightMap = createSubTexture(
      image,
      colorWidth,
      packedHalfHeight,
      packedWidth,
      packedHalfHeight,
      THREE.NoColorSpace,
    );

    configureFloorMaterial(floorMat, floorColorMap, floorHeightMap, floorLightMap);
  });
  floorAtlasTexture.colorSpace = THREE.SRGBColorSpace;

  configureFloorMaterial(floorMat, floorAtlasTexture, floorAtlasTexture, floorAtlasTexture);

  const wallMat = createSurfaceMaterial({
    color: 0x3a4157,
    roughness: 0.85,
    emissive: new THREE.Color(
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
    ),
  });

  const platformMat = createSurfaceMaterial({ color: 0x7b879f, roughness: 0.78, metalness: 0.12 });
  const wallGeometry = new THREE.BoxGeometry(TUNING.world.wallThickness, TUNING.world.wallHeight, segmentLength);
  const rightWallTiledGeometry = new THREE.BoxGeometry(
    TUNING.world.wallThickness,
    TUNING.world.wallHeight * TUNING.world.rightWallTiledHeightRatio,
    segmentLength,
  );
  const rightWallTopGeometry = new THREE.BoxGeometry(
    TUNING.world.wallThickness,
    TUNING.world.wallHeight * (1 - TUNING.world.rightWallTiledHeightRatio),
    segmentLength,
  );

  const rightWallAlbedoMap = textureLoader.load("resources/materials/wall_tile_simple/cartoon_subway_tiles.png");
  rightWallAlbedoMap.wrapS = THREE.RepeatWrapping;
  rightWallAlbedoMap.wrapT = THREE.RepeatWrapping;
  rightWallAlbedoMap.repeat.set(TUNING.rightWallTexture.repeatX, TUNING.rightWallTexture.repeatY);
  rightWallAlbedoMap.colorSpace = THREE.SRGBColorSpace;

  const rightWallNormalMap = textureLoader.load("resources/materials/wall_tile/subway_tiles_normal_heightA_v2.png");
  rightWallNormalMap.wrapS = THREE.RepeatWrapping;
  rightWallNormalMap.wrapT = THREE.RepeatWrapping;
  rightWallNormalMap.repeat.set(TUNING.rightWallTexture.repeatX, TUNING.rightWallTexture.repeatY);
  rightWallNormalMap.colorSpace = THREE.NoColorSpace;

  const rightWallMat = new THREE.MeshPhongMaterial({
    map: rightWallAlbedoMap,
    emissive: new THREE.Color(
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
    ),
  });
  rightWallMat.needsUpdate = true;

  const pitWallMat = new THREE.MeshStandardMaterial({
    map: rightWallAlbedoMap,
    normalMap: rightWallNormalMap,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.04,
  });
  pitWallMat.normalScale.set(TUNING.rightWallTexture.normalScale, TUNING.rightWallTexture.normalScale);

  const pitEdgeMat = new THREE.MeshStandardMaterial({
    map: rightWallAlbedoMap,
    normalMap: rightWallNormalMap,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.04,
  });
  pitEdgeMat.normalScale.set(TUNING.rightWallTexture.normalScale, TUNING.rightWallTexture.normalScale);

  const rightWallTopMat = new THREE.MeshPhongMaterial({
    map: rightWallTopAlbedoMap,
    transparent: true,
    alphaTest: TUNING.rightWallTopTexture.alphaTest,
    side: THREE.DoubleSide,
    emissive: new THREE.Color(
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
      TUNING.lighting.wallBrightness - 1,
    ),
  });
  rightWallTopMat.needsUpdate = true;

  return {
    attachOutline,
    createSurfaceMaterial,
    environmentAssets: {
      floorMat,
      wallMat,
      wallGeometry,
      rightWallTiledGeometry,
      rightWallTopGeometry,
      rightWallMat,
      rightWallTopMat,
      corridorHalfWidth,
      segmentLength,
    },
    floorMat,
    platformMat,
    pitWallMat,
    pitEdgeMat,
  };
};
