'use client';
import React, { useEffect, useMemo } from 'react';
import {
  createContourOverlayMaterial,
  createContourOverlayGroup,
  disposeContourOverlayGroup,
} from '../../utils/contourShader';

const ContourOverlay3D = ({
  gltfScene,
  showContours = false,
  contourInterval = 2,
  majorEvery = 5,
  baseElevation = 0,
  dimTerrain = 0,
}) => {
  const material = useMemo(
    () =>
      createContourOverlayMaterial({
        interval: contourInterval,
        majorEvery,
        baseElevation,
        dimTerrain,
        showContours,
      }),
    // Crear el ShaderMaterial una sola vez por montaje; los parámetros se actualizan vía uniforms
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    if (!material?.uniforms) return;
    material.uniforms.uInterval.value = Math.max(0.25, Number(contourInterval) || 2.0);
    material.uniforms.uMajorEvery.value = Math.max(1.0, Number(majorEvery) || 5.0);
    material.uniforms.uBaseElevation.value = Number(baseElevation) || 0.0;
    material.uniforms.uDimTerrain.value = Number(dimTerrain) || 0.0;
    material.uniforms.uShowContours.value = showContours ? 1.0 : 0.0;
  }, [material, showContours, contourInterval, majorEvery, baseElevation, dimTerrain]);

  const overlayGroup = useMemo(() => {
    if (!gltfScene) return null;
    return createContourOverlayGroup(gltfScene, material);
  }, [gltfScene, material]);

  useEffect(() => {
    return () => {
      if (overlayGroup) {
        disposeContourOverlayGroup(overlayGroup, { disposeMaterial: false });
      }
    };
  }, [overlayGroup]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  if (!overlayGroup) return null;

  return <primitive object={overlayGroup} />;
};

export default React.memo(ContourOverlay3D);
