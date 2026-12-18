import React, { useMemo, memo } from 'react';
import * as THREE from 'three';
import { Html, Line } from '@react-three/drei';

const DistanceVisual = ({ markers, lineHeightOffset = 0 }) => {
  const measurementData = useMemo(() => {
    if (!markers || markers.length < 2) return null;

    const point1 = new THREE.Vector3(
      markers[0].position[0],
      markers[0].position[1] + lineHeightOffset,
      markers[0].position[2]
    );

    const point2 = new THREE.Vector3(
      markers[1].position[0],
      markers[1].position[1] + lineHeightOffset,
      markers[1].position[2]
    );

    const distance = point1.distanceTo(point2);
    const middlePoint = new THREE.Vector3().addVectors(point1, point2).multiplyScalar(0.5);

    return { point1, point2, distance, middlePoint };
  }, [markers, lineHeightOffset]);

  if (!markers || markers.length === 0) return null;

  return (
    <group>
      {/* Marcadores visibles A y B (siempre legibles a cualquier distancia del terreno) */}
      {markers.map((marker, idx) => {
        const pointLabel = idx === 0 ? 'A' : 'B';
        return (
          <group key={marker.id || idx} position={marker.position}>
            <mesh renderOrder={10000}>
              <sphereGeometry args={[0.28, 16, 16]} />
              <meshBasicMaterial color="#0CDBFF" depthTest={false} />
            </mesh>
            <Html
              center
              position={[0, 0.45, 0]}
              style={{ pointerEvents: 'none' }}
              zIndexRange={[0, 5000]}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  transform: 'translateY(-10px)',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '9999px',
                    backgroundColor: '#02121B',
                    border: '2px solid #0CDBFF',
                    color: '#0CDBFF',
                    fontSize: '12px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 12px rgba(12, 219, 255, 0.75), 0 2px 6px rgba(0,0,0,0.8)',
                    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
                  }}
                >
                  {pointLabel}
                </div>
                <div
                  style={{
                    width: '2px',
                    height: '8px',
                    backgroundColor: '#0CDBFF',
                    boxShadow: '0 0 6px rgba(12, 219, 255, 0.8)',
                  }}
                />
                <div
                  style={{
                    width: '7px',
                    height: '7px',
                    borderRadius: '9999px',
                    backgroundColor: '#0CDBFF',
                    border: '1.5px solid #02121B',
                    boxShadow: '0 0 8px rgba(12, 219, 255, 0.9)',
                  }}
                />
              </div>
            </Html>
          </group>
        );
      })}

      {/* Línea y etiqueta de distancia cuando ya existen ambos puntos */}
      {measurementData && (
        <>
          <Line
            points={[measurementData.point1, measurementData.point2]}
            color="#0CDBFF"
            lineWidth={3.5}
            depthTest={false}
            renderOrder={9999}
          />
          <Html
            center
            position={[measurementData.middlePoint.x, measurementData.middlePoint.y + 0.3, measurementData.middlePoint.z]}
            style={{ pointerEvents: 'none' }}
            zIndexRange={[0, 5000]}
          >
            <div style={{
              color: 'white',
              textAlign: 'center',
              fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
              whiteSpace: 'nowrap',
              textShadow: '0 2px 4px rgba(0,0,0,0.9), 0 0 10px rgba(0,0,0,0.7)',
            }}>
              <div style={{ fontSize: '13px', fontWeight: '800', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#0CDBFF' }}>
                Distancia
              </div>
              <div style={{ fontSize: '15px', fontWeight: '800', color: 'white', marginTop: '2px' }}>
                {measurementData.distance.toFixed(2)} m
              </div>
            </div>
          </Html>
        </>
      )}
    </group>
  );
};

export default memo(DistanceVisual);
