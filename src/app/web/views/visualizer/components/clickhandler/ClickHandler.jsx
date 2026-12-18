'use client';
import React, { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';

// Gizmo 3D de precisión (anillo blanco fino + núcleo oscuro/cian sutil, acorde al HUD de MyView)
const Gizmo = React.memo(React.forwardRef(function Gizmo(_, ref) {
    const ringPoints = useMemo(() => {
        const pts = [];
        const segments = 32;
        const radius = 0.2;
        for (let i = 0; i <= segments; i++) {
            const theta = (i / segments) * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
        }
        return pts;
    }, []);

    return (
        <group ref={ref} visible={false}>
            <Line
                points={ringPoints}
                color="#ffffff"
                lineWidth={1.6}
                transparent
                opacity={0.9}
                depthTest={false}
                renderOrder={9998}
                userData={{ isGizmo: true }}
            />
            <mesh renderOrder={9999} userData={{ isGizmo: true }}>
                <sphereGeometry args={[0.045, 16, 16]} />
                <meshBasicMaterial color="#0CDBFF" depthWrite={false} depthTest={false} />
            </mesh>
        </group>
    );
}));

const ClickHandler = ({ onAddMarker, onAddView360Marker, addView360Mode, objectRef }) => {
    const { camera, scene, gl } = useThree();

    const gizmoGroupRef = useRef(null);
    const magnifierContainerRef = useRef(null);
    const magnifierCanvasRef = useRef(null);
    const magnifierCtxRef = useRef(null);

    const raycasterRef = useRef(null);
    const mouseVecRef = useRef(new THREE.Vector2());
    const pointerRef = useRef({ clientX: 0, clientY: 0, dirty: false, active: false, isTouch: false });
    const isHoveringRef = useRef(false);
    const lastRaycastTimeRef = useRef(0);
    const lastDrawTimeRef = useRef(0);
    const lastCamPosRef = useRef(new THREE.Vector3());
    const lastCamQuatRef = useRef(new THREE.Quaternion());
    const magnifierDirtyRef = useRef(false);

    const getRaycaster = () => {
        if (!raycasterRef.current) {
            raycasterRef.current = new THREE.Raycaster();
            raycasterRef.current.firstHitOnly = true;
        }
        return raycasterRef.current;
    };

    const getRaycastTargets = () => {
        const target = objectRef?.current;
        if (target && target.isObject3D && target.layers) {
            return [target];
        }
        return scene.children.filter(
            (obj) => obj && obj.isObject3D && obj.layers && !obj.userData?.isGizmo
        );
    };

    const hideHoverVisuals = () => {
        isHoveringRef.current = false;
        if (gizmoGroupRef.current) {
            gizmoGroupRef.current.visible = false;
        }
        if (magnifierContainerRef.current) {
            magnifierContainerRef.current.style.opacity = '0';
        }
    };

    const handleCanvasClick = (event) => {
        if (event.button !== undefined && event.button !== 0) return;
        const canvas = gl.domElement;
        const rect = canvas.getBoundingClientRect();

        const mouse = mouseVecRef.current.set(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            -((event.clientY - rect.top) / rect.height) * 2 + 1
        );

        const raycaster = getRaycaster();
        raycaster.setFromCamera(mouse, camera);

        const intersects = raycaster
            .intersectObjects(getRaycastTargets(), true)
            .filter((item) => !item.object.userData?.isGizmo);

        if (intersects.length > 0) {
            const intersectPoint = intersects[0].point;
            if (addView360Mode) {
                onAddView360Marker([intersectPoint.x, intersectPoint.y, intersectPoint.z]);
            } else {
                onAddMarker([intersectPoint.x, intersectPoint.y, intersectPoint.z]);
            }
        }
    };

    // Solo registra coordenadas del puntero (sin raycast ni setState en pointermove -> 0 re-renders)
    useEffect(() => {
        const canvas = gl.domElement;

        const handlePointerMove = (event) => {
            if (event.pointerType === 'touch') {
                pointerRef.current.isTouch = true;
                hideHoverVisuals();
                return;
            }
            pointerRef.current.isTouch = false;
            pointerRef.current.clientX = event.clientX;
            pointerRef.current.clientY = event.clientY;
            pointerRef.current.active = true;
            pointerRef.current.dirty = true;
            magnifierDirtyRef.current = true;
        };

        const handlePointerLeave = () => {
            pointerRef.current.active = false;
            pointerRef.current.dirty = false;
            hideHoverVisuals();
        };

        canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
        canvas.addEventListener('pointerleave', handlePointerLeave, { passive: true });

        return () => {
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerleave', handlePointerLeave);
        };
    }, [gl]);

    // Raycast throttled (~30Hz) + lupa actualizada solo cuando cambia puntero o cámara
    useFrame(() => {
        const p = pointerRef.current;
        if (!p.active || p.isTouch) return;

        const now = performance.now();
        const canvas3d = gl.domElement;
        const rect = canvas3d.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        // 1. Raycast solo si el cursor se movió y pasaron >= 32ms
        if (p.dirty && now - lastRaycastTimeRef.current >= 32) {
            p.dirty = false;
            lastRaycastTimeRef.current = now;

            const mouse = mouseVecRef.current.set(
                ((p.clientX - rect.left) / rect.width) * 2 - 1,
                -((p.clientY - rect.top) / rect.height) * 2 + 1
            );

            const raycaster = getRaycaster();
            raycaster.setFromCamera(mouse, camera);

            const intersects = raycaster
                .intersectObjects(getRaycastTargets(), true)
                .filter((item) => !item.object.userData?.isGizmo);

            if (intersects.length > 0) {
                const pt = intersects[0].point;
                isHoveringRef.current = true;
                if (gizmoGroupRef.current) {
                    gizmoGroupRef.current.position.set(pt.x, pt.y + 0.015, pt.z);
                    gizmoGroupRef.current.visible = true;
                }
                if (magnifierContainerRef.current) {
                    const magY = p.clientY < 215 ? p.clientY + 34 : p.clientY - 190;
                    const magX = p.clientX - 83;
                    magnifierContainerRef.current.style.transform = `translate3d(${magX}px, ${magY}px, 0)`;
                    magnifierContainerRef.current.style.opacity = '1';
                }
                magnifierDirtyRef.current = true;
            } else {
                hideHoverVisuals();
            }
        }

        // 2. Redibujar la lupa solo si hay hover, pasó >= 33ms (~30 FPS) y se movió puntero o cámara
        if (!isHoveringRef.current || !magnifierCanvasRef.current) return;

        const camMoved =
            lastCamPosRef.current.distanceToSquared(camera.position) > 1e-6 ||
            Math.abs(lastCamQuatRef.current.dot(camera.quaternion)) < 0.999999;

        if ((!magnifierDirtyRef.current && !camMoved) || now - lastDrawTimeRef.current < 33) {
            return;
        }

        lastDrawTimeRef.current = now;
        magnifierDirtyRef.current = false;
        lastCamPosRef.current.copy(camera.position);
        lastCamQuatRef.current.copy(camera.quaternion);

        if (!magnifierCtxRef.current) {
            magnifierCtxRef.current = magnifierCanvasRef.current.getContext('2d', { alpha: false });
        }
        const ctx = magnifierCtxRef.current;
        if (!ctx) return;

        const x = p.clientX - rect.left;
        const y = p.clientY - rect.top;

        const scaleX = canvas3d.width / rect.width;
        const scaleY = canvas3d.height / rect.height;

        const sx_center = x * scaleX;
        const sy_center = y * scaleY;

        const magnifierSize = 156;
        const zoomLevel = 2.4;

        const sw = (magnifierSize / zoomLevel) * scaleX;
        const sh = (magnifierSize / zoomLevel) * scaleY;

        const sx = sx_center - sw / 2;
        const sy = sy_center - sh / 2;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';

        try {
            ctx.drawImage(canvas3d, sx, sy, sw, sh, 0, 0, magnifierSize, magnifierSize);
        } catch (e) {
            // Silencia si el canvas WebGL aún no tiene dimensiones válidas
        }
    });

    return (
        <group>
            {/* Plano invisible que captura clics y taps en PC y móvil */}
            <mesh
                onPointerDown={handleCanvasClick}
                position={[0, 0, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                visible={false}
            >
                <planeGeometry args={[2000, 2000]} />
                <meshBasicMaterial color="blue" transparent={true} opacity={0} />
            </mesh>

            {/* Mira 3D movida por ref (0 re-renders) */}
            <Gizmo ref={gizmoGroupRef} />

            {/* Lupa óptica con bisel de cristal oscuro (mismo lenguaje del Toolbar y Brújula de MyView) */}
            <Html calculatePosition={() => [0, 0, 0]} style={{ pointerEvents: 'none' }}>
                <div
                    ref={magnifierContainerRef}
                    style={{
                        position: 'fixed',
                        left: 0,
                        top: 0,
                        width: '166px',
                        height: '166px',
                        padding: '5px',
                        borderRadius: '50%',
                        background: 'linear-gradient(145deg, rgba(14, 28, 42, 0.92), rgba(3, 10, 18, 0.92))',
                        border: '1px solid rgba(255, 255, 255, 0.22)',
                        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(12, 219, 255, 0.14)',
                        pointerEvents: 'none',
                        zIndex: 999999,
                        opacity: 0,
                        willChange: 'transform, opacity',
                        transition: 'opacity 100ms ease-out',
                    }}
                >
                    <div
                        style={{
                            position: 'relative',
                            width: '156px',
                            height: '156px',
                            borderRadius: '50%',
                            overflow: 'hidden',
                            backgroundColor: '#050E17',
                            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.14), inset 0 6px 16px rgba(0, 0, 0, 0.35)',
                        }}
                    >
                        <canvas
                            ref={magnifierCanvasRef}
                            width={156}
                            height={156}
                            style={{
                                width: '156px',
                                height: '156px',
                                display: 'block',
                                borderRadius: '50%',
                            }}
                        />

                        {/* Brillo óptico sutil en la parte superior del lente */}
                        <div
                            style={{
                                position: 'absolute',
                                inset: 0,
                                borderRadius: '50%',
                                background: 'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 32%)',
                                pointerEvents: 'none',
                            }}
                        />

                        {/* Mira óptica limpia: 4 marcas perimetrales + anillo central fino con acento cian */}
                        <svg
                            viewBox="0 0 156 156"
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                pointerEvents: 'none',
                            }}
                        >
                            {/* 4 marcas cortas en el borde del lente */}
                            <g stroke="rgba(255, 255, 255, 0.55)" strokeWidth="1.25" strokeLinecap="round">
                                <line x1="78" y1="6" x2="78" y2="14" />
                                <line x1="78" y1="142" x2="78" y2="150" />
                                <line x1="6" y1="78" x2="14" y2="78" />
                                <line x1="142" y1="78" x2="150" y2="78" />
                            </g>

                            {/* Anillo central con 4 micro-guías cortas (sombra oscura + trazo blanco) */}
                            <g stroke="rgba(0, 0, 0, 0.55)" strokeWidth="2.6" strokeLinecap="round" fill="none">
                                <circle cx="78" cy="78" r="11" />
                                <line x1="78" y1="61" x2="78" y2="66" />
                                <line x1="78" y1="90" x2="78" y2="95" />
                                <line x1="61" y1="78" x2="66" y2="78" />
                                <line x1="90" y1="78" x2="95" y2="78" />
                            </g>
                            <g stroke="rgba(255, 255, 255, 0.92)" strokeWidth="1.2" strokeLinecap="round" fill="none">
                                <circle cx="78" cy="78" r="11" />
                                <line x1="78" y1="61" x2="78" y2="66" />
                                <line x1="78" y1="90" x2="78" y2="95" />
                                <line x1="61" y1="78" x2="66" y2="78" />
                                <line x1="90" y1="78" x2="95" y2="78" />
                            </g>
                        </svg>
                    </div>
                </div>
            </Html>
        </group>
    );
};

export default ClickHandler;
