import * as THREE from 'three';

/**
 * Crea un ShaderMaterial transparente de curvas de nivel topográficas y atenuación opcional de plano técnico.
 * Usa derivadas en pantalla (fwidth) para mantener líneas nítidas sin aliasing a cualquier distancia.
 */
export function createContourOverlayMaterial(options = {}) {
  const {
    interval = 2.0,
    majorEvery = 5.0,
    baseElevation = 0.0,
    minorColor = '#0CDBFF',
    majorColor = '#F59E0B',
    opacity = 0.88,
    dimTerrain = 0.0,
    showContours = true,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uInterval: { value: Math.max(0.25, Number(interval) || 2.0) },
      uMajorEvery: { value: Math.max(1.0, Number(majorEvery) || 5.0) },
      uBaseElevation: { value: Number(baseElevation) || 0.0 },
      uMinorColor: { value: new THREE.Color(minorColor) },
      uMajorColor: { value: new THREE.Color(majorColor) },
      uOpacity: { value: Number(opacity) || 0.88 },
      uDimTerrain: { value: Number(dimTerrain) || 0.0 },
      uShowContours: { value: showContours ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uInterval;
      uniform float uMajorEvery;
      uniform float uBaseElevation;
      uniform vec3 uMinorColor;
      uniform vec3 uMajorColor;
      uniform float uOpacity;
      uniform float uDimTerrain;
      uniform float uShowContours;
      varying vec3 vWorldPos;

      float contourLine(float val, float stepSize, float widthPx) {
        float scaled = val / max(stepSize, 0.05);
        float fw = fwidth(scaled);
        if (fw <= 0.00001) return 0.0;
        float dist = abs(fract(scaled - 0.5) - 0.5) / fw;
        float line = 1.0 - smoothstep(0.0, widthPx, dist);
        // Atenuar suavemente en paredes verticales extremas para evitar ruido/moiré
        float slopeFade = 1.0 - smoothstep(0.35, 0.85, fw);
        return line * slopeFade;
      }

      void main() {
        vec3 baseTint = vec3(0.02, 0.075, 0.125);
        if (uShowContours < 0.5) {
          if (uDimTerrain <= 0.01) discard;
          gl_FragColor = vec4(baseTint, uDimTerrain);
          return;
        }

        float elev = vWorldPos.y + uBaseElevation;
        float minor = contourLine(elev, uInterval, 1.15);
        float major = contourLine(elev, uInterval * max(uMajorEvery, 1.0), 1.85);

        float lineAlpha = max(minor * 0.62, major) * uOpacity;
        vec3 lineColor = mix(uMinorColor, uMajorColor, smoothstep(0.15, 0.6, major));

        float outAlpha = max(uDimTerrain, lineAlpha);
        if (outAlpha <= 0.015) discard;

        float colorFactor = clamp(lineAlpha / max(outAlpha, 0.001), 0.0, 1.0);
        vec3 finalColor = mix(baseTint, lineColor, colorFactor);
        gl_FragColor = vec4(finalColor, outAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    side: THREE.FrontSide,
  });
}

/**
 * Construye un THREE.Group con overlays que reutilizan la geometría de las mallas del modelo
 * sin clonar buffers ni interferir con el raycaster de marcadores/terrenos.
 */
export function createContourOverlayGroup(sourceScene, material) {
  const group = new THREE.Group();
  group.name = 'myview-contour-overlay-group';
  if (!sourceScene || !material) return group;

  sourceScene.updateMatrixWorld(true);
  sourceScene.traverse((node) => {
    if (node.isMesh && node.geometry && !node.userData?.isContourOverlay) {
      const overlayMesh = new THREE.Mesh(node.geometry, material);
      overlayMesh.matrixAutoUpdate = false;
      overlayMesh.matrix.copy(node.matrixWorld);
      overlayMesh.matrixWorld.copy(node.matrixWorld);
      overlayMesh.frustumCulled = true;
      overlayMesh.renderOrder = 2;
      overlayMesh.raycast = () => {};
      overlayMesh.userData.isContourOverlay = true;
      group.add(overlayMesh);
    }
  });

  return group;
}

/**
 * Libera el grupo de overlay sin destruir la geometría compartida del modelo GLTF.
 */
export function disposeContourOverlayGroup(group, { disposeMaterial = false } = {}) {
  if (!group) return;
  const seenMaterials = new Set();
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if (disposeMaterial && child.material && !seenMaterials.has(child.material)) {
      seenMaterials.add(child.material);
      child.material.dispose();
    }
  }
}
