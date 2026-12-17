'use client';
import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import {
  buildSceneHeightGrid,
  drapeSnapshotOnScene,
  sampleHeightGrid,
} from '../../utils/cadastralProjection';

const NOOP_RAYCAST = () => {};

function createFatLineObject(positions, { color, linewidth = 2, opacity = 0.95, renderOrder = 10, width = 1280, height = 720 }) {
  if (!positions || positions.length < 6) return null;
  const geo = new LineSegmentsGeometry();
  geo.setPositions(positions);
  const mat = new LineMaterial({
    color,
    linewidth,
    transparent: opacity < 1,
    opacity,
    depthTest: true,
    depthWrite: false,
    worldUnits: false,
  });
  mat.resolution.set(Math.max(1, width), Math.max(1, height));
  const line = new LineSegments2(geo, mat);
  line.renderOrder = renderOrder;
  line.raycast = NOOP_RAYCAST;
  line.frustumCulled = false;
  return line;
}

function disposeLineObjects(list) {
  list.forEach((obj) => {
    if (!obj) return;
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
}

function createPolygonFillGeometry(outerXZ, heightGrid, fallbackY) {
  if (!Array.isArray(outerXZ) || outerXZ.length < 3) return null;

  // Quitar vértice de cierre duplicado si existe
  let pts = outerXZ;
  if (
    pts.length > 3 &&
    Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05
  ) {
    pts = pts.slice(0, -1);
  }
  if (pts.length < 3) return null;

  const contour2D = pts.map((p) => new THREE.Vector2(p.x, p.z));
  const faces = THREE.ShapeUtils.triangulateShape(contour2D, []);
  if (!faces || faces.length === 0) return null;

  const pts3D = pts.map((p) => {
    const y = heightGrid
      ? sampleHeightGrid(heightGrid, p.x, p.z, 0.14)
      : fallbackY + 0.14;
    return { x: p.x, y, z: p.z };
  });

  const positions = [];
  for (let i = 0; i < faces.length; i++) {
    const [a, b, c] = faces[i];
    positions.push(
      pts3D[a].x, pts3D[a].y, pts3D[a].z,
      pts3D[b].x, pts3D[b].y, pts3D[b].z,
      pts3D[c].x, pts3D[c].y, pts3D[c].z
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

const CadastralLayer3D = ({
  snapshot,
  gltfScene,
  modelBounds,
  geoAnchor,
  northOffset = 0,
  visibility = {},
  selectedParcelId = null,
  onSelectParcel,
  disableInteraction = false,
}) => {
  const [hoveredId, setHoveredId] = useState(null);
  const size = useThree((state) => state.size);

  const heightGrid = useMemo(
    () => buildSceneHeightGrid(gltfScene, modelBounds, 96),
    [gltfScene, modelBounds]
  );

  const draped = useMemo(
    () =>
      drapeSnapshotOnScene(
        snapshot,
        gltfScene,
        modelBounds,
        geoAnchor,
        northOffset,
        heightGrid
      ),
    [snapshot, gltfScene, modelBounds, geoAnchor, northOffset, heightGrid]
  );

  const lineLayers = useMemo(() => {
    const w = size?.width || 1280;
    const h = size?.height || 720;
    return {
      ruralHalo: createFatLineObject(draped.ruralParcelPositions, {
        color: 0x020617,
        linewidth: 4.2,
        opacity: 0.65,
        renderOrder: 10,
        width: w,
        height: h,
      }),
      rural: createFatLineObject(draped.ruralParcelPositions, {
        color: 0x00f0ff,
        linewidth: 2.2,
        opacity: 0.98,
        renderOrder: 11,
        width: w,
        height: h,
      }),
      urbanHalo: createFatLineObject(draped.urbanParcelPositions, {
        color: 0x020617,
        linewidth: 4.0,
        opacity: 0.65,
        renderOrder: 10,
        width: w,
        height: h,
      }),
      urban: createFatLineObject(draped.urbanParcelPositions, {
        color: 0xf8fafc,
        linewidth: 2.2,
        opacity: 0.98,
        renderOrder: 11,
        width: w,
        height: h,
      }),
      primaryHalo: createFatLineObject(draped.primaryParcelPositions, {
        color: 0x020617,
        linewidth: 6.2,
        opacity: 0.78,
        renderOrder: 12,
        width: w,
        height: h,
      }),
      primary: createFatLineObject(draped.primaryParcelPositions, {
        color: 0xffe600,
        linewidth: 3.4,
        opacity: 1.0,
        renderOrder: 13,
        width: w,
        height: h,
      }),
      constructions: createFatLineObject(draped.constructionPositions, {
        color: 0xff6b35,
        linewidth: 2.0,
        opacity: 0.92,
        renderOrder: 10,
        width: w,
        height: h,
      }),
      contours: createFatLineObject(draped.contourPositions, {
        color: 0xffb020,
        linewidth: 1.6,
        opacity: 0.88,
        renderOrder: 9,
        width: w,
        height: h,
      }),
      roads: createFatLineObject(draped.roadPositions, {
        color: 0xffffff,
        linewidth: 1.8,
        opacity: 0.85,
        renderOrder: 9,
        width: w,
        height: h,
      }),
      streams: createFatLineObject(draped.streamPositions, {
        color: 0x38bdf8,
        linewidth: 2.2,
        opacity: 0.95,
        renderOrder: 9,
        width: w,
        height: h,
      }),
    };
    // Solo reconstruir geometrías cuando cambian los datos proyectados; resolution se actualiza aparte
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draped]);

  useEffect(() => {
    const w = Math.max(1, size?.width || 1280);
    const h = Math.max(1, size?.height || 720);
    Object.values(lineLayers).forEach((obj) => {
      if (obj?.material?.resolution) {
        obj.material.resolution.set(w, h);
      }
    });
  }, [lineLayers, size?.width, size?.height]);

  useEffect(() => {
    return () => {
      disposeLineObjects(Object.values(lineLayers));
    };
  }, [lineLayers]);

  const activeParcel = useMemo(() => {
    if (!selectedParcelId) return null;
    return draped.parcelMeta.find((p) => p.id === selectedParcelId) || null;
  }, [draped.parcelMeta, selectedParcelId]);

  const selectedFillGeo = useMemo(() => {
    if (!activeParcel) return null;
    return createPolygonFillGeometry(
      activeParcel.outerXZ,
      heightGrid,
      activeParcel.centroid3D?.[1] ?? modelBounds?.minY ?? 0
    );
  }, [activeParcel, heightGrid, modelBounds]);

  useEffect(() => {
    return () => {
      if (selectedFillGeo) selectedFillGeo.dispose();
    };
  }, [selectedFillGeo]);

  // Limitar estrictamente los portales Html para evitar sobrecarga del DOM/useFrame
  const visibleBadges = useMemo(() => {
    if (visibility.parcels === false || visibility.labels === false) return [];
    const inside = draped.parcelMeta.filter((p) => p.insideModel || p.isPrimary);
    const pool = inside.length > 0 ? inside : draped.parcelMeta;
    return [...pool]
      .sort((a, b) => {
        if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
        return (a.distToCenter || 0) - (b.distToCenter || 0);
      })
      .slice(0, 8);
  }, [draped.parcelMeta, visibility.parcels, visibility.labels]);

  const visibleContourLabels = useMemo(() => {
    if (!visibility.officialContours || visibility.labels === false) return [];
    return (draped.contourLabels || []).slice(0, 6);
  }, [draped.contourLabels, visibility.officialContours, visibility.labels]);

  if (!snapshot?.layers) return null;

  return (
    <group name="myview-cadastral-layer">
      {visibility.parcels !== false && (
        <>
          {lineLayers.ruralHalo && <primitive object={lineLayers.ruralHalo} />}
          {lineLayers.rural && <primitive object={lineLayers.rural} />}
          {lineLayers.urbanHalo && <primitive object={lineLayers.urbanHalo} />}
          {lineLayers.urban && <primitive object={lineLayers.urban} />}
          {lineLayers.primaryHalo && <primitive object={lineLayers.primaryHalo} />}
          {lineLayers.primary && <primitive object={lineLayers.primary} />}
        </>
      )}

      {visibility.constructions !== false && lineLayers.constructions && (
        <primitive object={lineLayers.constructions} />
      )}

      {visibility.officialContours && lineLayers.contours && (
        <primitive object={lineLayers.contours} />
      )}

      {visibility.roads && lineLayers.roads && (
        <primitive object={lineLayers.roads} />
      )}

      {visibility.streams && lineLayers.streams && (
        <primitive object={lineLayers.streams} />
      )}

      {visibility.parcels !== false && selectedFillGeo && (
        <mesh geometry={selectedFillGeo} renderOrder={8} raycast={NOOP_RAYCAST}>
          <meshBasicMaterial
            color={activeParcel?.isPrimary ? '#FFE600' : '#00F0FF'}
            transparent
            opacity={0.26}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {visibleBadges.map((parcel) => {
        const isSelected = selectedParcelId === parcel.id;
        const isHovered = hoveredId === parcel.id;
        return (
          <Html
            key={parcel.id}
            position={[
              parcel.centroid3D[0],
              parcel.centroid3D[1] + 0.6,
              parcel.centroid3D[2],
            ]}
            center
            zIndexRange={[10, 40]}
            style={{ pointerEvents: disableInteraction ? 'none' : 'auto' }}
          >
            <button
              type="button"
              onClick={(e) => {
                if (disableInteraction) return;
                e.stopPropagation();
                onSelectParcel?.(isSelected ? null : parcel);
              }}
              onMouseEnter={() => setHoveredId(parcel.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all border shadow-md whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-[#00F0FF] text-black border-white scale-110 shadow-[0_0_12px_rgba(0,240,255,0.7)]'
                  : parcel.isPrimary
                  ? 'bg-[#FFE600] text-black border-white hover:scale-105 shadow-[0_0_10px_rgba(255,230,0,0.45)]'
                  : isHovered
                  ? 'bg-[#00F0FF] text-black border-white'
                  : 'bg-black/85 text-[#00F0FF] border-[#00F0FF]/70 hover:bg-[#00F0FF] hover:text-black'
              }`}
              title={`Predio ${parcel.code}`}
            >
              {parcel.label || parcel.code}
            </button>
          </Html>
        );
      })}

      {visibleContourLabels.map((lbl) => (
        <Html
          key={lbl.id}
          position={[lbl.position[0], lbl.position[1] + 0.3, lbl.position[2]]}
          center
          zIndexRange={[5, 25]}
          style={{ pointerEvents: 'none' }}
        >
          <span className="px-1.5 py-0.5 rounded bg-black/70 border border-amber-400/50 text-amber-300 text-[9px] font-mono font-semibold whitespace-nowrap">
            {lbl.elevation} m
          </span>
        </Html>
      ))}
    </group>
  );
};

export default React.memo(CadastralLayer3D);
