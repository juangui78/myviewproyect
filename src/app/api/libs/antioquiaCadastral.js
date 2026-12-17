const VISOR_GEO_BASE =
  'https://geodatos.antioquia.gov.co/server/rest/services/Catastro/Visor_Geo/FeatureServer';
const CARTO_IGAC_BASE =
  'https://geodatos.antioquia.gov.co/server/rest/services/Catastro/CartografiaAntioquiaIGAC/FeatureServer';

const ANTIOQUIA_BOUNDS = {
  minLat: 5.3,
  maxLat: 8.95,
  minLng: -77.25,
  maxLng: -73.8,
};

function round6(num) {
  const n = Number(num);
  return Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : 0;
}

function sanitizeCoords2D(coords) {
  if (!Array.isArray(coords)) return [];
  if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    return [round6(coords[0]), round6(coords[1])];
  }
  return coords.map(sanitizeCoords2D);
}

function collectLonLatPoints(coords, out = []) {
  if (!Array.isArray(coords)) return out;
  if (coords.length >= 2 && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    out.push([coords[0], coords[1]]);
    return out;
  }
  for (let i = 0; i < coords.length; i++) {
    collectLonLatPoints(coords[i], out);
  }
  return out;
}

function computeGeometryCentroid(geometry) {
  if (!geometry?.coordinates) return null;
  const pts = collectLonLatPoints(geometry.coordinates);
  if (pts.length === 0) return null;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [lng, lat] = pts[i];
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return {
    lng: round6((minLng + maxLng) / 2),
    lat: round6((minLat + maxLat) / 2),
  };
}

function pointInRing(lng, lat, ring) {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeometry(lng, lat, geometry) {
  if (!geometry?.coordinates) return false;
  if (geometry.type === 'Polygon') {
    const outer = geometry.coordinates[0];
    if (!pointInRing(lng, lat, outer)) return false;
    for (let h = 1; h < geometry.coordinates.length; h++) {
      if (pointInRing(lng, lat, geometry.coordinates[h])) return false;
    }
    return true;
  }
  if (geometry.type === 'MultiPolygon') {
    for (let p = 0; p < geometry.coordinates.length; p++) {
      const poly = geometry.coordinates[p];
      if (poly?.[0] && pointInRing(lng, lat, poly[0])) {
        let inHole = false;
        for (let h = 1; h < poly.length; h++) {
          if (pointInRing(lng, lat, poly[h])) {
            inHole = true;
            break;
          }
        }
        if (!inHole) return true;
      }
    }
  }
  return false;
}

function computeApproxAreaAndPerimeter(geometry) {
  if (!geometry?.coordinates) return { areaM2: 0, perimeterM: 0 };
  const centroid = computeGeometryCentroid(geometry);
  if (!centroid) return { areaM2: 0, perimeterM: 0 };

  const latMeters = 111132.92;
  const lngMeters = 111412.84 * Math.cos((centroid.lat * Math.PI) / 180);

  const ringStats = (ring) => {
    if (!Array.isArray(ring) || ring.length < 3) return { area: 0, perim: 0 };
    let area2 = 0;
    let perim = 0;
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const x1 = (ring[i][0] - centroid.lng) * lngMeters;
      const y1 = (ring[i][1] - centroid.lat) * latMeters;
      const x2 = (ring[j][0] - centroid.lng) * lngMeters;
      const y2 = (ring[j][1] - centroid.lat) * latMeters;
      area2 += x1 * y2 - x2 * y1;
      perim += Math.hypot(x2 - x1, y2 - y1);
    }
    return { area: Math.abs(area2) / 2, perim };
  };

  if (geometry.type === 'Polygon') {
    const outer = ringStats(geometry.coordinates[0]);
    let holesArea = 0;
    for (let h = 1; h < geometry.coordinates.length; h++) {
      holesArea += ringStats(geometry.coordinates[h]).area;
    }
    return {
      areaM2: Math.round(Math.max(0, outer.area - holesArea) * 100) / 100,
      perimeterM: Math.round(outer.perim * 100) / 100,
    };
  }

  if (geometry.type === 'MultiPolygon') {
    let totalArea = 0;
    let totalPerim = 0;
    for (let p = 0; p < geometry.coordinates.length; p++) {
      const poly = geometry.coordinates[p];
      if (!poly?.[0]) continue;
      const outer = ringStats(poly[0]);
      totalArea += outer.area;
      totalPerim += outer.perim;
      for (let h = 1; h < poly.length; h++) {
        totalArea -= ringStats(poly[h]).area;
      }
    }
    return {
      areaM2: Math.round(Math.max(0, totalArea) * 100) / 100,
      perimeterM: Math.round(totalPerim * 100) / 100,
    };
  }

  return { areaM2: 0, perimeterM: 0 };
}

function normalizeGeometry(geometry) {
  if (!geometry || !geometry.type || !geometry.coordinates) return null;
  const supported = ['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString'];
  if (!supported.includes(geometry.type)) return null;
  return {
    type: geometry.type,
    coordinates: sanitizeCoords2D(geometry.coordinates),
  };
}

function buildEnvelope(lat, lng, radiusMeters) {
  const clampedRadius = Math.max(50, Math.min(1500, Number(radiusMeters) || 300));
  const dLat = clampedRadius / 111132.0;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = clampedRadius / (111320.0 * cosLat);
  const minLng = lng - dLng;
  const maxLng = lng + dLng;
  const minLat = lat - dLat;
  const maxLat = lat + dLat;
  const padLat = dLat * 0.6;
  const padLng = dLng * 0.6;
  return {
    clampedRadius,
    envelope: `${minLng.toFixed(6)},${minLat.toFixed(6)},${maxLng.toFixed(6)},${maxLat.toFixed(6)}`,
    clipBbox: {
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
    },
  };
}

/**
 * Recorta una polilínea al bounding box de interés (conservando segmentos que entran/salen)
 * y aplica simplificación Douglas-Peucker para mantener el snapshot compacto y rápido.
 */
function clipPolylineToBbox(coords, bbox) {
  if (!Array.isArray(coords) || coords.length < 2 || !bbox) return [];
  const inBox = (pt) =>
    pt[0] >= bbox.minLng &&
    pt[0] <= bbox.maxLng &&
    pt[1] >= bbox.minLat &&
    pt[1] <= bbox.maxLat;

  // Cohen-Sutherland / Liang-Barsky rápido para verificar si un segmento intersecta el bbox
  const segIntersectsBox = (a, b) => {
    const minX = Math.min(a[0], b[0]);
    const maxX = Math.max(a[0], b[0]);
    const minY = Math.min(a[1], b[1]);
    const maxY = Math.max(a[1], b[1]);
    return !(maxX < bbox.minLng || minX > bbox.maxLng || maxY < bbox.minLat || minY > bbox.maxLat);
  };

  const chunks = [];
  let current = [];

  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    if (inBox(a) || inBox(b) || segIntersectsBox(a, b)) {
      if (current.length === 0) current.push(a);
      current.push(b);
    } else if (current.length >= 2) {
      chunks.push(current);
      current = [];
    } else {
      current = [];
    }
  }
  if (current.length >= 2) chunks.push(current);
  return chunks;
}

function simplifyLineDP(pts, toleranceDeg = 0.000012) {
  if (!Array.isArray(pts) || pts.length <= 2) return pts;
  const sqTol = toleranceDeg * toleranceDeg;

  const sqSegDist = (p, p1, p2) => {
    let x = p1[0];
    let y = p1[1];
    let dx = p2[0] - x;
    let dy = p2[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = p2[0];
        y = p2[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = p[0] - x;
    dy = p[1] - y;
    return dx * dx + dy * dy;
  };

  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxSq = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const sq = sqSegDist(pts[i], pts[first], pts[last]);
      if (sq > maxSq) {
        maxSq = sq;
        index = i;
      }
    }
    if (maxSq > sqTol && index !== -1) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

function clipAndSimplifyGeometry(geometry, clipBbox) {
  if (!geometry?.coordinates) return null;
  if (geometry.type === 'LineString') {
    const chunks = clipBbox ? clipPolylineToBbox(geometry.coordinates, clipBbox) : [geometry.coordinates];
    const simplified = chunks.map((c) => simplifyLineDP(c)).filter((c) => c.length >= 2);
    if (simplified.length === 0) return null;
    if (simplified.length === 1) {
      return { type: 'LineString', coordinates: simplified[0] };
    }
    return { type: 'MultiLineString', coordinates: simplified };
  }
  if (geometry.type === 'MultiLineString') {
    const allChunks = [];
    geometry.coordinates.forEach((line) => {
      const chunks = clipBbox ? clipPolylineToBbox(line, clipBbox) : [line];
      chunks.forEach((c) => {
        const s = simplifyLineDP(c);
        if (s.length >= 2) allChunks.push(s);
      });
    });
    if (allChunks.length === 0) return null;
    if (allChunks.length === 1) {
      return { type: 'LineString', coordinates: allChunks[0] };
    }
    return { type: 'MultiLineString', coordinates: allChunks };
  }
  return geometry;
}

async function queryArcgisGeoJson(url, paramsObj, timeoutMs = 15000) {
  const params = new URLSearchParams({
    outFields: '*',
    outSR: '4326',
    f: 'geojson',
    ...paramsObj,
  });
  const fullUrl = `${url}/query?${params.toString()}`;
  const res = await fetch(fullUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} en ${url}`);
  }
  const data = await res.json();
  if (data?.error) {
    throw new Error(data.error.message || `Error ArcGIS en ${url}`);
  }
  return Array.isArray(data?.features) ? data.features : [];
}

function normalizeParcelFeature(feature, kind, idx, anchorCenter, safeNpnFilter) {
  const geom = normalizeGeometry(feature?.geometry);
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return null;

  const p = feature.properties || {};
  const code = String(
    p.TERRENO_CODIGO || p.NPN || p.CODIGO || p.CBML || p.CHIP || p.LOCAL_ID || ''
  ).trim();
  const label = String(p.ETIQUETA || p.NOMBRE || p.CODIGO_MANZANA || code.slice(-5) || `Predio ${idx + 1}`).trim();
  const approx = computeApproxAreaAndPerimeter(geom);
  const rawArea = Number(p.Shape__Area ?? p.AREA_TERRENO ?? p.AREA ?? p.areaM2);
  const rawLength = Number(p.Shape__Length ?? p.PERIMETRO ?? p.perimeterM);

  const filterUpper = (safeNpnFilter || '').toUpperCase();
  const matchesFilter =
    Boolean(filterUpper) &&
    (code.toUpperCase().includes(filterUpper) ||
      label.toUpperCase() === filterUpper ||
      String(p.LOCAL_ID || '').toUpperCase().includes(filterUpper));

  const containsAnchor =
    anchorCenter && Number.isFinite(anchorCenter.lat) && Number.isFinite(anchorCenter.lng)
      ? pointInGeometry(anchorCenter.lng, anchorCenter.lat, geom)
      : false;

  return {
    type: 'Feature',
    geometry: geom,
    properties: {
      id: String(p.OBJECTID || p.GLOBALID || `${kind}-${idx}-${code || label}`),
      code: code || label,
      label,
      localId: p.LOCAL_ID ? String(p.LOCAL_ID).trim() : null,
      kind,
      areaM2: Number.isFinite(rawArea) && rawArea > 0 ? Math.round(rawArea * 100) / 100 : approx.areaM2,
      perimeterM:
        Number.isFinite(rawLength) && rawLength > 0 ? Math.round(rawLength * 100) / 100 : approx.perimeterM,
      municipality: p.MUNICIPIO ? String(p.MUNICIPIO).trim() : null,
      ficha: p.FICHA ? String(p.FICHA).trim() : null,
      matricula: p.MATRICULA ? String(p.MATRICULA).trim() : null,
      vereda: p.VEREDA ? String(p.VEREDA).trim() : null,
      isPrimary: matchesFilter || containsAnchor,
    },
  };
}

function normalizeConstructionFeature(feature, kind, idx) {
  const geom = normalizeGeometry(feature?.geometry);
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) return null;
  const p = feature.properties || {};
  return {
    type: 'Feature',
    geometry: geom,
    properties: {
      id: String(p.OBJECTID || `const-${kind}-${idx}`),
      kind,
      code: p.CONSTRUCCION_CODIGO || p.ETIQUETA || null,
    },
  };
}

function normalizeContourFeature(feature, idx, clipBbox = null) {
  const geom = normalizeGeometry(feature?.geometry);
  if (!geom || (geom.type !== 'LineString' && geom.type !== 'MultiLineString')) return null;
  const clipped = clipAndSimplifyGeometry(geom, clipBbox);
  if (!clipped) return null;
  const p = feature.properties || {};
  const elev = Number(
    p.ALTURA_SOBRE_NIVEL_MAR ?? p.ELEVATION ?? p.elevation ?? p.COTA ?? p.cota ?? p.CONTOUR ?? p.contour
  );
  return {
    type: 'Feature',
    geometry: clipped,
    properties: {
      id: String(p.OBJECTID || `contour-${idx}`),
      elevation: Number.isFinite(elev) ? elev : null,
      type: p.TIPO_CURVA_NIVEL != null ? String(p.TIPO_CURVA_NIVEL) : null,
    },
  };
}

function normalizeLinearFeature(feature, kind, idx, clipBbox = null) {
  const geom = normalizeGeometry(feature?.geometry);
  if (!geom || (geom.type !== 'LineString' && geom.type !== 'MultiLineString')) return null;
  const clipped = clipAndSimplifyGeometry(geom, clipBbox);
  if (!clipped) return null;
  const p = feature.properties || {};
  return {
    type: 'Feature',
    geometry: clipped,
    properties: {
      id: String(p.OBJECTID || `${kind}-${idx}`),
      name: p.NOMBRE || p.NAME || p.TIPO_VIA || p.TIPO || null,
      kind,
    },
  };
}

function computeMedianElevation(contours) {
  const elevations = contours
    .map((c) => c?.properties?.elevation)
    .filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);
  if (elevations.length === 0) return 0;
  const mid = Math.floor(elevations.length / 2);
  const median =
    elevations.length % 2 !== 0
      ? elevations[mid]
      : (elevations[mid - 1] + elevations[mid]) / 2;
  return Math.round(median * 10) / 10;
}

export async function fetchAntioquiaCadastral({
  lat,
  lng,
  radiusMeters = 300,
  npnFilter = '',
}) {
  const warnings = [];
  const safeFilter = String(npnFilter || '')
    .replace(/[^a-zA-Z0-9\-_.]/g, '')
    .trim();

  let resolvedLat = Number(lat);
  let resolvedLng = Number(lng);

  // Si no se pasaron coordenadas pero sí un código predial / NPN, intentar localizarlo primero
  if ((!Number.isFinite(resolvedLat) || !Number.isFinite(resolvedLng)) && safeFilter) {
    const whereClause = `TERRENO_CODIGO LIKE '%${safeFilter}%' OR LOCAL_ID LIKE '%${safeFilter}%' OR ETIQUETA = '${safeFilter}'`;
    const lookupResults = await Promise.allSettled([
      queryArcgisGeoJson(`${VISOR_GEO_BASE}/3`, { where: whereClause, resultRecordCount: '5' }),
      queryArcgisGeoJson(`${VISOR_GEO_BASE}/6`, { where: whereClause, resultRecordCount: '5' }),
    ]);

    const foundFeatures = [];
    lookupResults.forEach((r) => {
      if (r.status === 'fulfilled' && r.value.length > 0) {
        foundFeatures.push(...r.value);
      }
    });

    if (foundFeatures.length === 0) {
      throw new Error(
        `No se encontró el predio "${safeFilter}" en Catastro Antioquia. Ingresa las coordenadas aproximadas (lat, lng) del lote.`
      );
    }

    const centroid = computeGeometryCentroid(foundFeatures[0].geometry);
    if (!centroid) {
      throw new Error('El predio encontrado no tiene una geometría válida.');
    }
    resolvedLat = centroid.lat;
    resolvedLng = centroid.lng;
  }

  if (
    !Number.isFinite(resolvedLat) ||
    !Number.isFinite(resolvedLng) ||
    resolvedLat < -90 ||
    resolvedLat > 90 ||
    resolvedLng < -180 ||
    resolvedLng > 180
  ) {
    throw new Error('Debes indicar coordenadas válidas (latitud, longitud) o un código predial.');
  }

  if (
    resolvedLat < ANTIOQUIA_BOUNDS.minLat ||
    resolvedLat > ANTIOQUIA_BOUNDS.maxLat ||
    resolvedLng < ANTIOQUIA_BOUNDS.minLng ||
    resolvedLng > ANTIOQUIA_BOUNDS.maxLng
  ) {
    warnings.push(
      'Las coordenadas parecen estar fuera de Antioquia; el servidor de Catastro Antioquia podría no retornar predios en esta zona.'
    );
  }

  const { clampedRadius, envelope, clipBbox } = buildEnvelope(resolvedLat, resolvedLng, radiusMeters);
  const commonSpatial = {
    geometry: envelope,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    maxAllowableOffset: '0.00001',
  };

  const layerJobs = [
    {
      key: 'ruralParcels',
      label: 'Predios Rurales',
      promise: queryArcgisGeoJson(`${VISOR_GEO_BASE}/3`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
    {
      key: 'urbanParcels',
      label: 'Predios Urbanos',
      promise: queryArcgisGeoJson(`${VISOR_GEO_BASE}/6`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
    {
      key: 'ruralConstructions',
      label: 'Construcciones Rurales',
      promise: queryArcgisGeoJson(`${VISOR_GEO_BASE}/4`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
    {
      key: 'urbanConstructions',
      label: 'Construcciones Urbanas',
      promise: queryArcgisGeoJson(`${VISOR_GEO_BASE}/7`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
    {
      key: 'contours',
      label: 'Curvas de Nivel IGAC',
      promise: queryArcgisGeoJson(`${CARTO_IGAC_BASE}/3`, {
        ...commonSpatial,
        resultRecordCount: '200',
      }),
    },
    {
      key: 'roads',
      label: 'Vías IGAC',
      promise: queryArcgisGeoJson(`${CARTO_IGAC_BASE}/1`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
    {
      key: 'streams',
      label: 'Drenajes IGAC',
      promise: queryArcgisGeoJson(`${CARTO_IGAC_BASE}/2`, {
        ...commonSpatial,
        resultRecordCount: '150',
      }),
    },
  ];

  const settled = await Promise.allSettled(layerJobs.map((j) => j.promise));
  let succeededCount = 0;
  const rawByKey = {};

  settled.forEach((res, idx) => {
    const job = layerJobs[idx];
    if (res.status === 'fulfilled') {
      succeededCount += 1;
      rawByKey[job.key] = res.value;
    } else {
      rawByKey[job.key] = [];
      warnings.push(`No se pudo consultar ${job.label}: ${res.reason?.message || 'tiempo agotado'}`);
    }
  });

  if (succeededCount === 0) {
    return {
      allFailed: true,
      warnings,
      resolvedCenter: { lat: round6(resolvedLat), lng: round6(resolvedLng) },
      radiusMeters: clampedRadius,
      layers: { parcels: [], constructions: [], contours: [], roads: [], streams: [] },
      summary: {
        ruralParcels: 0,
        urbanParcels: 0,
        constructions: 0,
        contourLines: 0,
        roads: 0,
        streams: 0,
        detectedBaseElevation: 0,
      },
    };
  }

  const anchorCenter = { lat: resolvedLat, lng: resolvedLng };
  const ruralNorm = rawByKey.ruralParcels
    .map((f, i) => normalizeParcelFeature(f, 'rural', i, anchorCenter, safeFilter))
    .filter(Boolean);
  const urbanNorm = rawByKey.urbanParcels
    .map((f, i) => normalizeParcelFeature(f, 'urbano', i, anchorCenter, safeFilter))
    .filter(Boolean);

  // Deduplicar por id o código+área
  const seenParcels = new Set();
  const parcels = [];
  [...ruralNorm, ...urbanNorm].forEach((feat) => {
    const dedupKey = `${feat.properties.kind}:${feat.properties.code}:${feat.properties.areaM2}`;
    if (!seenParcels.has(dedupKey)) {
      seenParcels.add(dedupKey);
      parcels.push(feat);
    }
  });

  const constructions = [
    ...rawByKey.ruralConstructions.map((f, i) => normalizeConstructionFeature(f, 'rural', i)),
    ...rawByKey.urbanConstructions.map((f, i) => normalizeConstructionFeature(f, 'urbano', i)),
  ].filter(Boolean);

  const contours = rawByKey.contours
    .map((f, i) => normalizeContourFeature(f, i, clipBbox))
    .filter(Boolean);

  const roads = rawByKey.roads
    .map((f, i) => normalizeLinearFeature(f, 'via', i, clipBbox))
    .filter(Boolean);

  const streams = rawByKey.streams
    .map((f, i) => normalizeLinearFeature(f, 'drenaje', i, clipBbox))
    .filter(Boolean);

  const detectedBaseElevation = computeMedianElevation(contours);

  return {
    allFailed: false,
    warnings,
    resolvedCenter: { lat: round6(resolvedLat), lng: round6(resolvedLng) },
    radiusMeters: clampedRadius,
    layers: {
      parcels,
      constructions,
      contours,
      roads,
      streams,
    },
    summary: {
      ruralParcels: ruralNorm.length,
      urbanParcels: urbanNorm.length,
      constructions: constructions.length,
      contourLines: contours.length,
      roads: roads.length,
      streams: streams.length,
      detectedBaseElevation,
    },
  };
}

export function normalizeManualGeoJSON(geojson, { lat, lng } = {}) {
  let rawFeatures = [];
  if (geojson?.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
    rawFeatures = geojson.features;
  } else if (geojson?.type === 'Feature') {
    rawFeatures = [geojson];
  } else if (geojson?.type && geojson?.coordinates) {
    rawFeatures = [{ type: 'Feature', geometry: geojson, properties: {} }];
  } else {
    throw new Error('El archivo no es un GeoJSON válido (se esperaba FeatureCollection o Feature).');
  }

  let resolvedLat = Number(lat);
  let resolvedLng = Number(lng);

  if (!Number.isFinite(resolvedLat) || !Number.isFinite(resolvedLng)) {
    const allPts = [];
    rawFeatures.forEach((f) => {
      if (f?.geometry?.coordinates) {
        collectLonLatPoints(f.geometry.coordinates, allPts);
      }
    });
    if (allPts.length === 0) {
      throw new Error('El archivo GeoJSON no contiene geometrías con coordenadas válidas.');
    }
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    allPts.forEach(([x, y]) => {
      if (x < minLng) minLng = x;
      if (x > maxLng) maxLng = x;
      if (y < minLat) minLat = y;
      if (y > maxLat) maxLat = y;
    });
    resolvedLng = round6((minLng + maxLng) / 2);
    resolvedLat = round6((minLat + maxLat) / 2);
  }

  const anchorCenter = { lat: resolvedLat, lng: resolvedLng };
  const parcels = [];
  const constructions = [];
  const contours = [];
  const roads = [];
  const streams = [];

  rawFeatures.slice(0, 500).forEach((f, idx) => {
    const geom = normalizeGeometry(f?.geometry);
    if (!geom) return;
    const props = f?.properties || {};
    const layerTag = String(
      props.layer || props.LAYER || props.tipo || props.TIPO || props.name || ''
    ).toLowerCase();

    if (geom.type === 'Polygon' || geom.type === 'MultiPolygon') {
      if (layerTag.includes('construc') || layerTag.includes('building') || layerTag.includes('edific')) {
        const c = normalizeConstructionFeature({ geometry: geom, properties: props }, 'manual', idx);
        if (c) constructions.push(c);
      } else {
        const kind = layerTag.includes('urbano') ? 'urbano' : 'rural';
        const parcel = normalizeParcelFeature(
          { geometry: geom, properties: { ...props, ETIQUETA: props.ETIQUETA || props.name || props.NAME } },
          kind,
          idx,
          anchorCenter,
          ''
        );
        if (parcel) parcels.push(parcel);
      }
    } else if (geom.type === 'LineString' || geom.type === 'MultiLineString') {
      const hasElev =
        props.ALTURA_SOBRE_NIVEL_MAR != null ||
        props.elevation != null ||
        props.ELEVATION != null ||
        props.COTA != null ||
        props.cota != null ||
        props.contour != null ||
        props.CONTOUR != null ||
        layerTag.includes('curva') ||
        layerTag.includes('contour');

      if (hasElev) {
        const contour = normalizeContourFeature({ geometry: geom, properties: props }, idx);
        if (contour) contours.push(contour);
      } else if (
        layerTag.includes('drenaje') ||
        layerTag.includes('quebrada') ||
        layerTag.includes('rio') ||
        layerTag.includes('stream') ||
        layerTag.includes('water')
      ) {
        const st = normalizeLinearFeature({ geometry: geom, properties: props }, 'drenaje', idx);
        if (st) streams.push(st);
      } else {
        const rd = normalizeLinearFeature({ geometry: geom, properties: props }, 'via', idx);
        if (rd) roads.push(rd);
      }
    }
  });

  const detectedBaseElevation = computeMedianElevation(contours);

  return {
    resolvedCenter: { lat: round6(resolvedLat), lng: round6(resolvedLng) },
    layers: {
      parcels,
      constructions,
      contours,
      roads,
      streams,
    },
    summary: {
      ruralParcels: parcels.filter((p) => p.properties.kind === 'rural').length,
      urbanParcels: parcels.filter((p) => p.properties.kind === 'urbano').length,
      constructions: constructions.length,
      contourLines: contours.length,
      roads: roads.length,
      streams: streams.length,
      detectedBaseElevation,
    },
  };
}
