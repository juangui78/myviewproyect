import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

/**
 * Parsea coordenadas escritas manualmente ("6.3912, -75.2614") o URLs de Google Maps.
 */
export function parseGoogleMapsOrCoords(input) {
  if (!input || typeof input !== 'string') return null;
  const text = input.trim();
  if (!text) return null;

  // 1. Formato Google Maps !3dLAT!4dLNG
  const embedMatch = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (embedMatch) {
    const lat = Number(embedMatch[1]);
    const lng = Number(embedMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. Formato Google Maps @LAT,LNG o q=LAT,LNG o ll=LAT,LNG
  const urlCoordMatch = text.match(/(?:@|[?&](?:q|ll|center)=)(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/);
  if (urlCoordMatch) {
    const lat = Number(urlCoordMatch[1]);
    const lng = Number(urlCoordMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. Par numérico directo "lat, lng" o "lat lng"
  const pairMatch = text.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Convierte un archivo KML (XML texto) a GeoJSON FeatureCollection en el navegador.
 */
export function parseKmlToGeoJson(kmlText) {
  if (typeof DOMParser === 'undefined') {
    throw new Error('DOMParser no está disponible en este entorno');
  }
  const parser = new DOMParser();
  const xml = parser.parseFromString(kmlText, 'text/xml');
  const parseErr = xml.getElementsByTagName('parsererror');
  if (parseErr && parseErr.length > 0) {
    throw new Error('El archivo KML no es un XML válido');
  }

  const parseCoordsText = (raw) => {
    if (!raw) return [];
    return raw
      .trim()
      .split(/\s+/)
      .map((token) => {
        const parts = token.split(',').map(Number);
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          return [parts[0], parts[1]];
        }
        return null;
      })
      .filter(Boolean);
  };

  const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
  const features = [];

  placemarks.forEach((pm, idx) => {
    const props = {};
    const nameEl = pm.getElementsByTagName('name')[0];
    if (nameEl?.textContent) props.ETIQUETA = nameEl.textContent.trim();
    const descEl = pm.getElementsByTagName('description')[0];
    if (descEl?.textContent) props.description = descEl.textContent.trim();

    const simpleData = Array.from(pm.getElementsByTagName('SimpleData'));
    simpleData.forEach((sd) => {
      const k = sd.getAttribute('name');
      if (k) props[k] = sd.textContent?.trim() || '';
    });

    const dataNodes = Array.from(pm.getElementsByTagName('Data'));
    dataNodes.forEach((dn) => {
      const k = dn.getAttribute('name');
      const val = dn.getElementsByTagName('value')[0]?.textContent?.trim();
      if (k && val !== undefined) props[k] = val;
    });

    const polygons = Array.from(pm.getElementsByTagName('Polygon'));
    polygons.forEach((poly) => {
      const outerEl = poly
        .getElementsByTagName('outerBoundaryIs')[0]
        ?.getElementsByTagName('coordinates')[0];
      const outerRing = parseCoordsText(outerEl?.textContent);
      if (outerRing.length >= 3) {
        const rings = [outerRing];
        const innerEls = Array.from(poly.getElementsByTagName('innerBoundaryIs'));
        innerEls.forEach((ib) => {
          const cEl = ib.getElementsByTagName('coordinates')[0];
          const hole = parseCoordsText(cEl?.textContent);
          if (hole.length >= 3) rings.push(hole);
        });
        features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: rings },
          properties: { ...props, id: props.id || `kml-poly-${idx}` },
        });
      }
    });

    const lineStrings = Array.from(pm.getElementsByTagName('LineString'));
    lineStrings.forEach((ls) => {
      const cEl = ls.getElementsByTagName('coordinates')[0];
      const coords = parseCoordsText(cEl?.textContent);
      if (coords.length >= 2) {
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
          properties: { ...props, id: props.id || `kml-line-${idx}` },
        });
      }
    });
  });

  if (features.length === 0) {
    throw new Error('No se encontraron polígonos ni líneas dentro del KML');
  }

  return { type: 'FeatureCollection', features };
}

/**
 * Proyecta coordenadas WGS84 (lat, lng) al plano horizontal (X, Z) de Three.js.
 * Coherente con northUtils.js: 0° = -Z (Norte), 90° = +X (Este).
 */
export function latLngToLocalXZ(lat, lng, anchor, northOffset = 0, modelCenter = { x: 0, z: 0 }) {
  const anchorLat = Number(anchor?.lat);
  const anchorLng = Number(anchor?.lng);
  if (!Number.isFinite(anchorLat) || !Number.isFinite(anchorLng)) {
    return { x: modelCenter.x || 0, z: modelCenter.z || 0 };
  }

  const latRad = (anchorLat * Math.PI) / 180;
  const metersPerDegLat =
    111132.92 - 559.82 * Math.cos(2 * latRad) + 1.175 * Math.cos(4 * latRad);
  const metersPerDegLng =
    111412.84 * Math.cos(latRad) - 93.5 * Math.cos(3 * latRad);

  const dNorth = (lat - anchorLat) * metersPerDegLat;
  const dEast = (lng - anchorLng) * metersPerDegLng;

  const totalDeg = (Number(northOffset) || 0) + (Number(anchor?.rotationOffset) || 0);
  const rad = (totalDeg * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const scale = Number(anchor?.scale) > 0 ? Number(anchor.scale) : 1;

  const worldX =
    (modelCenter.x || 0) + (dEast * cosR + dNorth * sinR) * scale + (Number(anchor?.offsetX) || 0);
  const worldZ =
    (modelCenter.z || 0) + (dEast * sinR - dNorth * cosR) * scale + (Number(anchor?.offsetZ) || 0);

  return { x: worldX, z: worldZ };
}

function isPointNearModel(x, z, boundsPad) {
  if (!boundsPad) return true;
  return (
    x >= boundsPad.minX &&
    x <= boundsPad.maxX &&
    z >= boundsPad.minZ &&
    z <= boundsPad.maxZ
  );
}

function densifyPointsXZ(pointsXZ, maxStep, boundsPad, budgetState) {
  if (!Array.isArray(pointsXZ) || pointsXZ.length < 2) return pointsXZ || [];
  const out = [pointsXZ[0]];

  for (let i = 0; i < pointsXZ.length - 1; i++) {
    const a = pointsXZ[i];
    const b = pointsXZ[i + 1];
    const nearModel =
      isPointNearModel(a.x, a.z, boundsPad) || isPointNearModel(b.x, b.z, boundsPad);

    if (nearModel && budgetState.remaining > 0) {
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.min(12, Math.floor(dist / maxStep));
      if (steps > 1 && budgetState.remaining >= steps) {
        budgetState.remaining -= steps;
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          out.push({
            x: a.x + (b.x - a.x) * t,
            z: a.z + (b.z - a.z) * t,
          });
        }
      }
    }
    out.push(b);
  }
  return out;
}

/**
 * Construye una grilla espacial 2D (Float32Array) con la altura Y del modelo 3D
 * muestreando vértices una sola vez (máx ~80k muestras, < 5 ms) para evitar miles
 * de raycasts síncronos en el hilo principal.
 */
export function buildSceneHeightGrid(sourceScene, modelBounds, gridSize = 96) {
  const fallbackY = Number.isFinite(modelBounds?.minY) ? modelBounds.minY : 0;
  if (!sourceScene) return null;

  sourceScene.updateMatrixWorld(true);

  let minX = modelBounds?.minX;
  let maxX = modelBounds?.maxX;
  let minZ = modelBounds?.minZ;
  let maxZ = modelBounds?.maxZ;

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(minZ) ||
    !Number.isFinite(maxZ)
  ) {
    const box = new THREE.Box3().setFromObject(sourceScene);
    if (box.isEmpty()) return null;
    minX = box.min.x;
    maxX = box.max.x;
    minZ = box.min.z;
    maxZ = box.max.z;
  }

  const padX = Math.max((maxX - minX) * 0.02, 1);
  const padZ = Math.max((maxZ - minZ) * 0.02, 1);
  minX -= padX;
  maxX += padX;
  minZ -= padZ;
  maxZ += padZ;

  const width = Math.max(maxX - minX, 1);
  const depth = Math.max(maxZ - minZ, 1);
  const size = Math.max(16, gridSize | 0);
  const cellW = width / (size - 1);
  const cellD = depth / (size - 1);

  const meshes = [];
  let totalVertices = 0;
  sourceScene.traverse((node) => {
    if (node.isMesh && !node.userData?.isContourOverlay && node.geometry?.attributes?.position) {
      meshes.push(node);
      totalVertices += node.geometry.attributes.position.count;
    }
  });

  if (meshes.length === 0 || totalVertices === 0) return null;

  const grid = new Float32Array(size * size);
  grid.fill(NaN);

  const step = Math.max(1, Math.floor(totalVertices / 80000));
  const v = new THREE.Vector3();

  for (let m = 0; m < meshes.length; m++) {
    const node = meshes[m];
    const posAttr = node.geometry.attributes.position;
    const count = posAttr.count;
    const mat = node.matrixWorld;

    for (let i = 0; i < count; i += step) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(mat);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) continue;
      if (v.x < minX || v.x > maxX || v.z < minZ || v.z > maxZ) continue;

      const col = Math.min(size - 1, Math.max(0, Math.round((v.x - minX) / cellW)));
      const row = Math.min(size - 1, Math.max(0, Math.round((v.z - minZ) / cellD)));
      const idx = row * size + col;
      if (Number.isNaN(grid[idx]) || v.y > grid[idx]) {
        grid[idx] = v.y;
      }
    }
  }

  // Hasta 6 pasadas rápidas de difusión 4-conectada para rellenar huecos entre triángulos
  const nextGrid = new Float32Array(grid.length);
  for (let pass = 0; pass < 6; pass++) {
    nextGrid.set(grid);
    let filledAny = false;
    for (let r = 0; r < size; r++) {
      const rowOff = r * size;
      for (let c = 0; c < size; c++) {
        const idx = rowOff + c;
        if (!Number.isNaN(grid[idx])) continue;

        let sum = 0;
        let cnt = 0;
        if (c > 0 && !Number.isNaN(grid[idx - 1])) {
          sum += grid[idx - 1];
          cnt++;
        }
        if (c < size - 1 && !Number.isNaN(grid[idx + 1])) {
          sum += grid[idx + 1];
          cnt++;
        }
        if (r > 0 && !Number.isNaN(grid[idx - size])) {
          sum += grid[idx - size];
          cnt++;
        }
        if (r < size - 1 && !Number.isNaN(grid[idx + size])) {
          sum += grid[idx + size];
          cnt++;
        }
        if (cnt > 0) {
          nextGrid[idx] = sum / cnt;
          filledAny = true;
        }
      }
    }
    grid.set(nextGrid);
    if (!filledAny) break;
  }

  for (let i = 0; i < grid.length; i++) {
    if (Number.isNaN(grid[i])) {
      grid[i] = fallbackY;
    }
  }

  return {
    grid,
    size,
    minX,
    maxX,
    minZ,
    maxZ,
    cellW,
    cellD,
    fallbackY,
  };
}

/**
 * Muestra la altura Y en O(1) mediante interpolación bilineal sobre la grilla precalculada.
 */
export function sampleHeightGrid(heightGrid, x, z, yBias = 0.2) {
  if (!heightGrid) return yBias;
  const { grid, size, minX, maxX, minZ, maxZ, cellW, cellD, fallbackY } = heightGrid;
  if (x < minX || x > maxX || z < minZ || z > maxZ) {
    return fallbackY + yBias;
  }

  const fx = (x - minX) / cellW;
  const fz = (z - minZ) / cellD;
  const c0 = Math.min(size - 1, Math.max(0, Math.floor(fx)));
  const r0 = Math.min(size - 1, Math.max(0, Math.floor(fz)));
  const c1 = Math.min(size - 1, c0 + 1);
  const r1 = Math.min(size - 1, r0 + 1);
  const tx = Math.min(1, Math.max(0, fx - c0));
  const tz = Math.min(1, Math.max(0, fz - r0));

  const y00 = grid[r0 * size + c0];
  const y10 = grid[r0 * size + c1];
  const y01 = grid[r1 * size + c0];
  const y11 = grid[r1 * size + c1];

  const y0 = y00 + (y10 - y00) * tx;
  const y1 = y01 + (y11 - y01) * tx;
  return y0 + (y1 - y0) * tz + yBias;
}

/**
 * Proyecta todas las capas de un snapshot catastral sobre el relieve 3D del modelo
 * usando una grilla de altura O(1) precalculada (cero raycasts síncronos en el hilo principal).
 */
export function drapeSnapshotOnScene(
  snapshot,
  sourceScene,
  modelBounds,
  geoAnchor,
  northOffset = 0,
  precomputedHeightGrid = null
) {
  const emptyResult = {
    ruralParcelPositions: new Float32Array(0),
    urbanParcelPositions: new Float32Array(0),
    primaryParcelPositions: new Float32Array(0),
    constructionPositions: new Float32Array(0),
    contourPositions: new Float32Array(0),
    roadPositions: new Float32Array(0),
    streamPositions: new Float32Array(0),
    parcelMeta: [],
    contourLabels: [],
  };

  const anchor = geoAnchor || snapshot?.geoAnchor;
  if (!snapshot?.layers || !anchor || !Number.isFinite(Number(anchor.lat)) || !Number.isFinite(Number(anchor.lng))) {
    return emptyResult;
  }

  const modelCenter = {
    x: modelBounds?.centerX ?? 0,
    z: modelBounds?.centerZ ?? 0,
  };
  const fallbackY = modelBounds?.minY ?? 0;
  const span = Math.max(modelBounds?.width || 100, modelBounds?.depth || 100, 40);
  const maxStep = Math.max(5, span / 24);

  const boundsPad = modelBounds
    ? {
        minX: modelBounds.minX - modelBounds.width * 0.35,
        maxX: modelBounds.maxX + modelBounds.width * 0.35,
        minZ: modelBounds.minZ - modelBounds.depth * 0.35,
        maxZ: modelBounds.maxZ + modelBounds.depth * 0.35,
      }
    : null;

  const strictBounds = modelBounds
    ? {
        minX: modelBounds.minX - 5,
        maxX: modelBounds.maxX + 5,
        minZ: modelBounds.minZ - 5,
        maxZ: modelBounds.maxZ + 5,
      }
    : null;

  const heightGrid =
    precomputedHeightGrid || buildSceneHeightGrid(sourceScene, modelBounds, 96);

  const sampleY = (x, z, yBias = 0.18) => {
    if (!heightGrid || !isPointNearModel(x, z, boundsPad)) {
      return fallbackY + yBias;
    }
    return sampleHeightGrid(heightGrid, x, z, yBias);
  };

  const budgetState = { remaining: 1400 };

  const projectRingOrLine = (lonLatList, isClosed, yBias, outSegments) => {
    if (!Array.isArray(lonLatList) || lonLatList.length < 2) return [];
    const ptsXZ = lonLatList.map(([lng, lat]) =>
      latLngToLocalXZ(lat, lng, anchor, northOffset, modelCenter)
    );
    if (isClosed && ptsXZ.length >= 3) {
      const first = ptsXZ[0];
      const last = ptsXZ[ptsXZ.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) > 0.05) {
        ptsXZ.push({ x: first.x, z: first.z });
      }
    }
    const denseXZ = densifyPointsXZ(ptsXZ, maxStep, boundsPad, budgetState);
    const pts3D = denseXZ.map((p) => ({
      x: p.x,
      y: sampleY(p.x, p.z, yBias),
      z: p.z,
    }));

    for (let i = 0; i < pts3D.length - 1; i++) {
      const a = pts3D[i];
      const b = pts3D[i + 1];
      outSegments.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    return ptsXZ;
  };

  const ruralSegs = [];
  const urbanSegs = [];
  const primarySegs = [];
  const constructionSegs = [];
  const contourSegs = [];
  const roadSegs = [];
  const streamSegs = [];
  const parcelMeta = [];
  const contourLabels = [];

  const parcels = snapshot.layers.parcels || [];
  parcels.forEach((feat, idx) => {
    const geom = feat?.geometry;
    const props = feat?.properties || {};
    if (!geom?.coordinates) return;

    const isPrimary = Boolean(props.isPrimary);
    const targetSegs = isPrimary
      ? primarySegs
      : props.kind === 'urbano'
      ? urbanSegs
      : ruralSegs;
    const yBias = isPrimary ? 0.28 : 0.2;

    const polyList =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
        ? geom.coordinates
        : [];

    let outerXZ = null;
    polyList.forEach((rings) => {
      rings.forEach((ring, rIdx) => {
        const projected = projectRingOrLine(ring, true, yBias, targetSegs);
        if (rIdx === 0 && !outerXZ && projected.length >= 3) {
          outerXZ = projected;
        }
      });
    });

    if (outerXZ && outerXZ.length >= 3) {
      let sumX = 0;
      let sumZ = 0;
      const count = outerXZ.length > 3 ? outerXZ.length - 1 : outerXZ.length;
      for (let i = 0; i < count; i++) {
        sumX += outerXZ[i].x;
        sumZ += outerXZ[i].z;
      }
      const cx = sumX / count;
      const cz = sumZ / count;
      const insideModel =
        strictBounds &&
        (isPointNearModel(cx, cz, strictBounds) ||
          outerXZ.some((p) => isPointNearModel(p.x, p.z, strictBounds)));

      parcelMeta.push({
        id: props.id || `parcel-${idx}`,
        code: props.code || props.label || `Predio ${idx + 1}`,
        label: props.label || props.code || `${idx + 1}`,
        kind: props.kind || 'rural',
        areaM2: props.areaM2 || 0,
        perimeterM: props.perimeterM || 0,
        municipality: props.municipality || null,
        ficha: props.ficha || null,
        matricula: props.matricula || null,
        vereda: props.vereda || null,
        isPrimary,
        insideModel: Boolean(insideModel),
        distToCenter: Math.hypot(cx - modelCenter.x, cz - modelCenter.z),
        centroid3D: [cx, sampleY(cx, cz, 0.35), cz],
        outerXZ,
      });
    }
  });

  const constructions = snapshot.layers.constructions || [];
  constructions.forEach((feat) => {
    const geom = feat?.geometry;
    if (!geom?.coordinates) return;
    const polyList =
      geom.type === 'Polygon'
        ? [geom.coordinates]
        : geom.type === 'MultiPolygon'
        ? geom.coordinates
        : [];
    polyList.forEach((rings) => {
      rings.forEach((ring) => {
        projectRingOrLine(ring, true, 0.22, constructionSegs);
      });
    });
  });

  const contours = snapshot.layers.contours || [];
  contours.forEach((feat, idx) => {
    const geom = feat?.geometry;
    const props = feat?.properties || {};
    if (!geom?.coordinates) return;
    const lineList =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
        ? geom.coordinates
        : [];
    lineList.forEach((line) => {
      const projected = projectRingOrLine(line, false, 0.24, contourSegs);
      if (
        props.elevation !== null &&
        props.elevation !== undefined &&
        projected.length >= 2 &&
        contourLabels.length < 12
      ) {
        const mid = projected[Math.floor(projected.length / 2)];
        if (!strictBounds || isPointNearModel(mid.x, mid.z, strictBounds)) {
          contourLabels.push({
            id: props.id || `cl-${idx}`,
            elevation: props.elevation,
            position: [mid.x, sampleY(mid.x, mid.z, 0.35), mid.z],
          });
        }
      }
    });
  });

  const roads = snapshot.layers.roads || [];
  roads.forEach((feat) => {
    const geom = feat?.geometry;
    if (!geom?.coordinates) return;
    const lineList =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
        ? geom.coordinates
        : [];
    lineList.forEach((line) => {
      projectRingOrLine(line, false, 0.16, roadSegs);
    });
  });

  const streams = snapshot.layers.streams || [];
  streams.forEach((feat) => {
    const geom = feat?.geometry;
    if (!geom?.coordinates) return;
    const lineList =
      geom.type === 'LineString'
        ? [geom.coordinates]
        : geom.type === 'MultiLineString'
        ? geom.coordinates
        : [];
    lineList.forEach((line) => {
      projectRingOrLine(line, false, 0.16, streamSegs);
    });
  });

  return {
    ruralParcelPositions: new Float32Array(ruralSegs),
    urbanParcelPositions: new Float32Array(urbanSegs),
    primaryParcelPositions: new Float32Array(primarySegs),
    constructionPositions: new Float32Array(constructionSegs),
    contourPositions: new Float32Array(contourSegs),
    roadPositions: new Float32Array(roadSegs),
    streamPositions: new Float32Array(streamSegs),
    parcelMeta,
    contourLabels,
  };
}

/**
 * Construye un THREE.Group listo para Three.js imperativo (usado en EasyView)
 * con todas sus geometrías y materiales independientes.
 */
export function buildCadastralThreeGroup(drapedData, visibility = {}) {
  const group = new THREE.Group();
  group.name = 'myview-cadastral-group';
  if (!drapedData) return group;

  const resW = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1280;
  const resH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 720;

  const addLineLayer = (positions, colorHex, opacity = 0.95, renderOrder = 10, linewidth = 2.0) => {
    if (!positions || positions.length < 6) return;
    const geo = new LineSegmentsGeometry();
    geo.setPositions(positions);
    const mat = new LineMaterial({
      color: colorHex,
      linewidth,
      transparent: opacity < 1,
      opacity,
      depthTest: true,
      depthWrite: false,
      worldUnits: false,
    });
    mat.resolution.set(resW, resH);
    const lines = new LineSegments2(geo, mat);
    lines.renderOrder = renderOrder;
    lines.raycast = () => {};
    lines.frustumCulled = false;
    group.add(lines);
  };

  if (visibility.parcels !== false) {
    addLineLayer(drapedData.ruralParcelPositions, 0x020617, 0.65, 10, 4.2);
    addLineLayer(drapedData.ruralParcelPositions, 0x00f0ff, 0.98, 11, 2.2);
    addLineLayer(drapedData.urbanParcelPositions, 0x020617, 0.65, 10, 4.0);
    addLineLayer(drapedData.urbanParcelPositions, 0xf8fafc, 0.98, 11, 2.2);
    addLineLayer(drapedData.primaryParcelPositions, 0x020617, 0.78, 12, 6.2);
    addLineLayer(drapedData.primaryParcelPositions, 0xffe600, 1.0, 13, 3.4);
  }
  if (visibility.constructions !== false) {
    addLineLayer(drapedData.constructionPositions, 0xff6b35, 0.92, 10, 2.0);
  }
  if (visibility.officialContours) {
    addLineLayer(drapedData.contourPositions, 0xffb020, 0.88, 9, 1.6);
  }
  if (visibility.roads) {
    addLineLayer(drapedData.roadPositions, 0xffffff, 0.85, 9, 1.8);
  }
  if (visibility.streams) {
    addLineLayer(drapedData.streamPositions, 0x38bdf8, 0.95, 9, 2.2);
  }

  return group;
}

/**
 * Libera geometrías y materiales creados por buildCadastralThreeGroup.
 */
export function disposeCadastralThreeGroup(group) {
  if (!group) return;
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  }
}
