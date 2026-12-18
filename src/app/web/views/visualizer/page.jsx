'use client'
import React, { forwardRef } from 'react';
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Environment, OrbitControls, PointerLockControls, useProgress, TransformControls, Grid, Bvh, AdaptiveDpr } from "@react-three/drei";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader";
import { Suspense, useEffect, useState, useCallback, useMemo } from "react";
import { Button, Spinner, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, Input } from "@nextui-org/react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import { upload360PhotoAction } from "../user/feed/actions/uploadImage";
import Marker from "./components/markers/Markers";
import Marker360 from './components/markers/Marker360';
import ClickHandler from "./components/clickhandler/ClickHandler";
import * as THREE from 'three';
import AreaVisual from "./components/areaVisualizer/AreaVisual";
import DistanceVisual from "./components/areaVisualizer/DistanceVisual";
import Toolbar from "./components/toolbar/Toolbar";
import Terrains from "./components/tables/terrains/Terrains.jsx"
import History from "./components/tables/history/History.jsx"
import CameraController from './components/cameras/CameraController';
import InformationCard from './components/information/InformationCard.jsx';
import { decrypt } from '@/api/libs/crypto';
import { Toaster, toast } from 'sonner'
import { formatDate } from './js/dateFormat';
import { useSession } from "next-auth/react";
import { BlocksShuffle3 } from '@/web/global_components/icons/BlocksShuffle3';
import SliderLoading from './components/sliderLoading/SliderLoading';
import Whatsapp from '@/web/global_components/icons/Whatsapp';
import { Image } from '@nextui-org/react';
import Eye from '@/web/global_components/icons/Eye';
import gsap from "gsap";
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import dynamic from "next/dynamic";
import LoadingScreen from './components/loadingScreen/LoadingScreen.jsx';
import { get, set } from 'mongoose';
import Background360 from './components/background360/Background360';
import { isStandalonePwa, syncOfflineProjectIfDownloaded } from '@/web/global_components/pwa/offlineStore';
import { ErrorBoundary } from 'react-error-boundary';

const Photo360Modal = dynamic(() => import('./components/viewer360/PhotoSphereModal'), {
    ssr: false
});

const TerrainDetailCard = dynamic(() => import('./components/terrainDetail/TerrainDetailCard'), {
    ssr: false
});

import Compass, { CompassSync } from './components/compass/Compass';
import Minimap, { MinimapSync } from './components/minimap/Minimap';
import { getCameraWorldAzimuthDeg, getNorthResetCameraPosition, normalizeDegrees, computeModelBoundsAndFootprint } from './utils/northUtils';
import ContourOverlay3D from './components/cadastral/ContourOverlay3D';
import CadastralLayer3D from './components/cadastral/CadastralLayer3D';
import PlanLayersPanel from './components/cadastral/PlanLayersPanel';
import CadastralEditorSection from './components/cadastral/CadastralEditorSection';

const BackArrowIcon = ({ className = "w-4 h-4" }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2.5" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

const ModelComponent = forwardRef(({ gltf }, ref) => {
    return (
        <Bvh firstHitOnly>
            <primitive object={gltf.scene} ref={ref} scale={1} />
        </Bvh>
    );
});

ModelComponent.displayName = 'ModelComponent';

const CaptureHelper = ({ onReady }) => {
    const { gl, scene } = useThree();
    useEffect(() => {
        if (onReady) {
            onReady(() => {
                try {
                    // Calcular Bounding Box real de la escena
                    const box = new THREE.Box3().setFromObject(scene);
                    const center = new THREE.Vector3();
                    box.getCenter(center);
                    const size = new THREE.Vector3();
                    box.getSize(size);

                    const halfW = Math.max(size.x, 1) / 2 * 1.08;
                    const halfD = Math.max(size.z, 1) / 2 * 1.08;

                    // Cámara ortográfica cenital (top-down perfecta, sin perspectiva)
                    const orthoCamera = new THREE.OrthographicCamera(
                        -halfW, halfW,    // left, right
                         halfD, -halfD,   // top, bottom  (Z negativo = adelante en SVG)
                        0.01,
                        Math.max(size.y, 1) * 3 + 500
                    );
                    // Posicionar directamente sobre el centro, mirando hacia abajo
                    orthoCamera.position.set(center.x, box.max.y + Math.max(size.y, 1) * 2, center.z);
                    orthoCamera.up.set(0, 0, -1); // Norte apunta hacia -Z en Three.js
                    orthoCamera.lookAt(center);
                    orthoCamera.updateMatrixWorld();

                    // Guardar tamaño original del canvas y ampliar para mayor resolución
                    const canvas = gl.domElement;
                    const origW = canvas.width;
                    const origH = canvas.height;
                    const captureW = 1024;
                    const captureH = Math.round(captureW * (halfD / halfW));
                    gl.setSize(captureW, captureH, false);

                    gl.render(scene, orthoCamera);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

                    // Restaurar tamaño original
                    gl.setSize(origW, origH, false);
                    return dataUrl;
                } catch (e) {
                    console.warn("Error capturing orthographic snapshot:", e);
                    return null;
                }
            });
        }
    }, [gl, scene, onReady]);
    return null;
};

const FadedGrid = ({ y = -0.05 }) => {
    const shaderMaterial = React.useMemo(() => {
        return new THREE.ShaderMaterial({
            uniforms: {
                gridSize: { value: 10.0 },
                sectionSize: { value: 50.0 },
                gridColor: { value: new THREE.Color("#ffffff") },
                fadeDistance: { value: 500.0 },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float gridSize;
                uniform float sectionSize;
                uniform vec3 gridColor;
                uniform float fadeDistance;
                varying vec3 vWorldPosition;

                float getGrid(vec2 pos, float size) {
                    vec2 coord = pos / size;
                    vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
                    float line = min(grid.x, grid.y);
                    return 1.0 - min(line, 1.0);
                }

                void main() {
                    float cell = getGrid(vWorldPosition.xz, gridSize);
                    float section = getGrid(vWorldPosition.xz, sectionSize);
                    
                    float linePattern = max(cell * 0.5, section * 0.95);
                    if (linePattern <= 0.02) discard;

                    float dist = length(vWorldPosition.xz);
                    float alpha = clamp(1.0 - (dist / fadeDistance), 0.0, 1.0);
                    alpha = pow(alpha, 1.1);

                    gl_FragColor = vec4(gridColor, linePattern * alpha * 0.9);
                }
            `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
    }, []);

    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]}>
            <planeGeometry args={[1000, 1000]} />
            <primitive object={shaderMaterial} attach="material" />
        </mesh>
    );
};



export const DATARANDOM = [ // informacion quemada mas adelante cuadramos esto
    "📍 Ubicación – Vereda Barro Blanco, Concepción, Antioquia",
    "🟢 A 20 min del casco urbano de Concepción",
    "🟢 A 25 min de San Vicente",
    "🟢 A 10 min del estadero El Tapón",
    "🟢 🚗 A 1h 30 del aeropuerto internacional José María Córdova",
    "🟢 🛣️ A 1h 10 de Rionegro y Marinilla",
    "🟢 🏙️ A 2h de Medellín",
    "🟢 🌄 A 40 min de Barbosa",
    "📐 Área total del lote:",
    "3.333 m²",
    "🔨 Incluye explanación de 400 m² lista para construir",
    "🛣️ Accesos y vías:",
    "🚗 A solo 10 min de la vía pavimentada que conecta San Vicente con Concepción",
    "💧 Servicios de fácil conexión:",
    "💡 Energía",
    "🚿 Agua",
    "🌐 Internet",
    "🏡 Usos posibles según certificado de usos del suelo:",
    "✅ Turismo rural",
    "✅ Vivienda",
    "✅ Agricultura",
    "✅ Inversión natural",
    "🌿 Atractivos del lote:",
    "🌳 Bosque nativo",
    "🐦 Avistamiento de aves",
    "😌 Zona tranquila para descanso",
    "📜 Estado legal:",
    "✔️ Escrituras al día en proindiviso.",
    "✔️ Licencia de construcción viable según usos del suelo y EOT municipal.",
    "💰 Precio de venta:",
    "$133.000.000 COP",
    "📞 Contacto directo:",
    "Esteban Gómez González",
    "📲 319 206 7689"
]


// const CameraDebugger = () => {
//     const { camera, gl } = useThree();

//     useEffect(() => {
//         const handleCameraChange = () => {
//             console.log(camera.position, "CAMERA POSITION");
//         };

//         // Escuchar el evento de cambio en OrbitControls
//         gl.domElement.addEventListener("pointermove", handleCameraChange);

//         return () => {
//             // Limpiar el evento al desmontar el componente
//             gl.domElement.removeEventListener("pointermove", handleCameraChange);
//         };
//     }, [camera, gl]);

//     return null; // Este componente no renderiza nada
// };



// Reusable instance of GLTFLoader to optimize memory usage, avoid garbage collection overhead,
// and reuse the same instance/workers across multiple loads (Meshopt + Draco + KTX2 Basis Universal).
let globalGltfLoader = null;
let globalKtx2Loader = null;
const getGltfLoader = (renderer = null) => {
    if (typeof window === 'undefined') return null;
    if (!globalGltfLoader) {
        globalGltfLoader = new GLTFLoader();
        globalGltfLoader.setMeshoptDecoder(MeshoptDecoder);

        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('/draco/');
        globalGltfLoader.setDRACOLoader(dracoLoader);

        globalKtx2Loader = new KTX2Loader();
        globalKtx2Loader.setTranscoderPath('/basis/');
        try {
            if (renderer) {
                globalKtx2Loader.detectSupport(renderer);
            } else {
                const probeCanvas = document.createElement('canvas');
                const glCtx = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
                if (glCtx) {
                    const astcExt = glCtx.getExtension('WEBGL_compressed_texture_astc');
                    globalKtx2Loader.workerConfig = {
                        astcSupported: !!astcExt,
                        astcHDRSupported: !!(astcExt && typeof astcExt.getSupportedProfiles === 'function' && astcExt.getSupportedProfiles().includes('hdr')),
                        etc1Supported: !!glCtx.getExtension('WEBGL_compressed_texture_etc1'),
                        etc2Supported: !!glCtx.getExtension('WEBGL_compressed_texture_etc'),
                        dxtSupported: !!glCtx.getExtension('WEBGL_compressed_texture_s3tc'),
                        bptcSupported: !!glCtx.getExtension('EXT_texture_compression_bptc'),
                        pvrtcSupported: !!(glCtx.getExtension('WEBGL_compressed_texture_pvrtc') || glCtx.getExtension('WEBKIT_WEBGL_compressed_texture_pvrtc')),
                    };
                }
            }
        } catch (err) {
            console.warn('KTX2 support probe warning:', err);
        }
        globalGltfLoader.setKTX2Loader(globalKtx2Loader);
    } else if (renderer && globalKtx2Loader) {
        try {
            globalKtx2Loader.detectSupport(renderer);
        } catch (_) {}
    }
    return globalGltfLoader;
};

const CameraViewManager = React.memo(({ cameraView,
    onUserControlChange,
    onLastCameraViewChange,
    orbitControlsRef
}) => {
    const { camera } = useThree();

    useEffect(() => {
        const positions = [
            { x: 0, y: 50, z: 0 },
            { x: -59.69, y: 103.87, z: -84.092 },
            { x: 475.40, y: 223.10, z: -84.77 },
            { x: -91.45, y: 71.300, z: -28.779 },
            { x: 90.581, y: 32.404, z: 51.591 },
        ];

        const targetPosition = positions[cameraView];

        // Solo ejecutar si realmente cambió la vista (no en cada render)
        if (onLastCameraViewChange && onUserControlChange) {
            // Marcar que la cámara está siendo controlada por el sistema
            onUserControlChange(false);

            // Deshabilitar controles temporalmente
            if (orbitControlsRef && orbitControlsRef.current) {
                orbitControlsRef.current.enabled = false;
            }

            // Usar gsap para animar la posición de la cámara
            gsap.to(camera.position, {
                x: targetPosition.x,
                y: targetPosition.y,
                z: targetPosition.z,
                duration: 1.5,
                ease: "power2.inOut",
                onUpdate: () => {
                    camera.lookAt(0, 0, 0);
                    if (orbitControlsRef && orbitControlsRef.current) {
                        orbitControlsRef.current.target.set(0, 0, 0);
                        orbitControlsRef.current.update();
                    }
                },
                onComplete: () => {
                    onLastCameraViewChange(cameraView);
                    // Re-habilitar controles después de la animación
                    if (orbitControlsRef && orbitControlsRef.current) {
                        orbitControlsRef.current.enabled = true;
                    }
                }
            });

            camera.updateProjectionMatrix();
        }
    }, [cameraView, camera, onUserControlChange, onLastCameraViewChange, orbitControlsRef]);

    return null;
});

CameraViewManager.displayName = 'CameraViewManager';

const ViewManager = React.memo(({ viewType, orbitControlsRef }) => {
    const { camera } = useThree();

    useEffect(() => {
        if (!orbitControlsRef || !orbitControlsRef.current) return;
        const controls = orbitControlsRef.current;

        // Si estamos en vista libre, desactivar OrbitControls y no interferir con la cámara
        if (viewType === 'free') {
            controls.enabled = false;
            return;
        }

        // Mantener el vector superior constante para evitar rotaciones y volteos extraños
        camera.up.set(0, 1, 0);

        if (viewType === 'plant') {
            // Deshabilitar rotación en los controles (solo permitir paneo y zoom)
            controls.enableRotate = false;
            controls.minPolarAngle = 0;
            controls.maxPolarAngle = Math.PI;

            // Cambiar el click izquierdo para realizar desplazamiento (pan)
            controls.mouseButtons = {
                LEFT: THREE.MOUSE.PAN,
                MIDDLE: THREE.MOUSE.DOLLY,
                RIGHT: THREE.MOUSE.PAN
            };

            const target = controls.target;
            const distance = camera.position.distanceTo(target);
            const currentFov = camera.fov || 75;
            const targetFov = 45;

            // Compensar distancia para mantener el mismo tamaño visual
            const fovFactor = Math.tan((currentFov * Math.PI) / 360) / Math.tan((targetFov * Math.PI) / 360);
            const targetDistance = distance * fovFactor;
            const targetY = target.y + (targetDistance > 10 ? targetDistance : 100);

            controls.enabled = false;

            gsap.to(camera, {
                fov: targetFov,
                duration: 1.2,
                ease: "power2.inOut",
                onUpdate: () => {
                    camera.updateProjectionMatrix();
                }
            });

            // Preservar el rumbo azimutal actual de la cámara con un offset mínimo para evitar gimbal lock
            const currentAzimuthRad = (getCameraWorldAzimuthDeg(camera) * Math.PI) / 180;
            const offsetX = -Math.sin(currentAzimuthRad) * 0.01;
            const offsetZ = Math.cos(currentAzimuthRad) * 0.01;

            gsap.to(camera.position, {
                x: target.x + offsetX,
                y: targetY,
                z: target.z + offsetZ,
                duration: 1.2,
                ease: "power2.inOut",
                onUpdate: () => {
                    camera.lookAt(target.x, target.y, target.z);
                    controls.update();
                },
                onComplete: () => {
                    controls.enabled = true;
                    camera.lookAt(target.x, target.y, target.z);
                    controls.update();
                }
            });
        } else if (viewType === 'isometric') {
            // Permitir rotación lateral (horizontal), pero bloquear la vertical a 35.26 grados de elevación
            controls.enableRotate = true;
            const rad35 = 35.264 * (Math.PI / 180);
            const isoPolarAngle = Math.PI / 2 - rad35; // 54.736 grados polar

            controls.minPolarAngle = isoPolarAngle;
            controls.maxPolarAngle = isoPolarAngle;

            // El click izquierdo rota horizontalmente, el click derecho desplaza (pan)
            controls.mouseButtons = {
                LEFT: THREE.MOUSE.ROTATE,
                MIDDLE: THREE.MOUSE.DOLLY,
                RIGHT: THREE.MOUSE.PAN
            };

            const target = controls.target;
            const distance = camera.position.distanceTo(target);
            const currentFov = camera.fov || 75;
            const targetFov = 30;

            // Compensar distancia para mantener el mismo tamaño visual
            const fovFactor = Math.tan((currentFov * Math.PI) / 360) / Math.tan((targetFov * Math.PI) / 360);
            const targetDistance = distance * fovFactor;
            const isoDistance = targetDistance > 10 ? targetDistance : 100;

            // Calcular posición isométrica estándar (azimut a 45 grados)
            const rad45 = 45 * (Math.PI / 180);
            const targetX = target.x + isoDistance * Math.cos(rad35) * Math.cos(rad45);
            const targetY = target.y + isoDistance * Math.sin(rad35);
            const targetZ = target.z + isoDistance * Math.cos(rad35) * Math.sin(rad45);

            controls.enabled = false;

            gsap.to(camera, {
                fov: targetFov,
                duration: 1.2,
                ease: "power2.inOut",
                onUpdate: () => {
                    camera.updateProjectionMatrix();
                }
            });

            gsap.to(camera.position, {
                x: targetX,
                y: targetY,
                z: targetZ,
                duration: 1.2,
                ease: "power2.inOut",
                onUpdate: () => {
                    camera.lookAt(target.x, target.y, target.z);
                    controls.update();
                },
                onComplete: () => {
                    controls.enabled = true;
                    camera.lookAt(target.x, target.y, target.z);
                    controls.update();
                }
            });
        } else {
            // Re-habilitar rotación de cámara y restaurar click izquierdo a rotación orbital
            // minPolarAngle = 0.05 (~2.8°) evita que la cámara entre en el polo exacto (gimbal lock) al inclinar hacia arriba
            controls.enableRotate = true;
            controls.minPolarAngle = 0.05;
            controls.maxPolarAngle = Math.PI - 0.05;
            controls.mouseButtons = {
                LEFT: THREE.MOUSE.ROTATE,
                MIDDLE: THREE.MOUSE.DOLLY,
                RIGHT: THREE.MOUSE.PAN
            };
            
            const targetFov = 75;
            if (camera.fov !== targetFov) {
                gsap.to(camera, {
                    fov: targetFov,
                    duration: 1.2,
                    ease: "power2.inOut",
                    onUpdate: () => {
                        camera.updateProjectionMatrix();
                    }
                });

                const target = controls.target;
                const distance = camera.position.distanceTo(target);
                const currentFov = camera.fov || 30;
                const fovFactor = Math.tan((currentFov * Math.PI) / 360) / Math.tan((targetFov * Math.PI) / 360);
                const targetDistance = distance * fovFactor;

                const dir = new THREE.Vector3().subVectors(camera.position, target).normalize();
                const newPos = new THREE.Vector3().addVectors(target, dir.multiplyScalar(targetDistance));

                controls.enabled = false;

                gsap.to(camera.position, {
                    x: newPos.x,
                    y: newPos.y,
                    z: newPos.z,
                    duration: 1.2,
                    ease: "power2.inOut",
                    onUpdate: () => {
                        camera.lookAt(target.x, target.y, target.z);
                        controls.update();
                    },
                    onComplete: () => {
                        controls.enabled = true;
                        controls.update();
                    }
                });
            } else {
                controls.update();
            }
        }
    }, [viewType, camera, orbitControlsRef]);

    return null;
});

ViewManager.displayName = 'ViewManager';

const FirstPersonNavigation = React.memo(({ enabled, onExit }) => {
    const { gl } = useThree();
    const controlsRef = React.useRef();
    const keysPressed = React.useRef({});

    useEffect(() => {
        if (!enabled) return;

        // Quitar el foco de cualquier botón previo (como el dropdown de la barra de herramientas)
        if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
        }

        const handleKeyDown = (e) => {
            if (e.key === 'Escape' || e.key === 'Esc') {
                if (document.pointerLockElement) {
                    document.exitPointerLock?.();
                } else {
                    onExit?.();
                }
                return;
            }
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

            const key = e.key.toLowerCase();
            const isNavKey = e.code === 'Space' || e.key === ' ' || 
                ['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key);

            // Bloquear en fase de captura para que ningún botón de la UI (ej. dropdown de NextUI) reciba la tecla
            if (isNavKey) {
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }
            }

            keysPressed.current[key] = true;
            if (e.code === 'Space' || e.key === ' ') {
                keysPressed.current[' '] = true;
            }
        };

        const handleKeyUp = (e) => {
            const key = e.key.toLowerCase();
            const isNavKey = e.code === 'Space' || e.key === ' ' || 
                ['w', 'a', 's', 'd', 'q', 'e', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key);

            if (isNavKey) {
                e.preventDefault();
                e.stopPropagation();
                if (typeof e.stopImmediatePropagation === 'function') {
                    e.stopImmediatePropagation();
                }
            }

            if (e.code === 'Space' || e.key === ' ') {
                keysPressed.current[' '] = false;
            }
            keysPressed.current[key] = false;
        };

        const handleWheel = (e) => {
            const controls = controlsRef.current;
            if (!controls) return;
            const distance = (e.deltaY < 0 ? 1 : -1) * 12;
            controls.moveForward(distance);
        };

        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('keyup', handleKeyUp, true);
        const domElem = gl.domElement;
        domElem.addEventListener('wheel', handleWheel, { passive: true });

        // Intentar fijar el puntero suavemente al entrar
        const timer = setTimeout(() => {
            try {
                controlsRef.current?.lock();
            } catch (_) {}
        }, 120);

        return () => {
            clearTimeout(timer);
            window.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('keyup', handleKeyUp, true);
            domElem.removeEventListener('wheel', handleWheel);
            if (document.pointerLockElement) {
                document.exitPointerLock?.();
            }
            keysPressed.current = {};
        };
    }, [enabled, gl.domElement, onExit]);

    useFrame((state, delta) => {
        if (!enabled) return;
        const controls = controlsRef.current;
        if (!controls) return;

        const safeDelta = Math.min(delta, 0.1);
        const speedMultiplier = keysPressed.current['shift'] ? 2.5 : 1.0;
        const moveSpeed = 65 * speedMultiplier * safeDelta;

        // Desplazamiento horizontal sobre el plano del terreno (WASD)
        if (keysPressed.current['w'] || keysPressed.current['arrowup']) {
            controls.moveForward(moveSpeed);
        }
        if (keysPressed.current['s'] || keysPressed.current['arrowdown']) {
            controls.moveForward(-moveSpeed);
        }
        if (keysPressed.current['d'] || keysPressed.current['arrowright']) {
            controls.moveRight(moveSpeed);
        }
        if (keysPressed.current['a'] || keysPressed.current['arrowleft']) {
            controls.moveRight(-moveSpeed);
        }

        // Elevación vertical (Q / Espacio = subir, E = bajar)
        if (keysPressed.current['q'] || keysPressed.current[' ']) {
            state.camera.position.y += moveSpeed;
        }
        if (keysPressed.current['e']) {
            state.camera.position.y -= moveSpeed;
        }
    });

    if (!enabled) return null;

    return (
        <PointerLockControls
            ref={controlsRef}
            selector="#visualizer-canvas"
        />
    );
});

FirstPersonNavigation.displayName = 'FirstPersonNavigation';

const App = () => {
    const [light, setLight] = useState('lobby')
    const [currentModel, setcurrentModel] = useState(null);
    const [gltf, setGltf] = useState(null);
    const { progress } = useProgress();
    const [selectedMarker, setSelectedMarker] = useState(null);
    const [markers, setMarkers] = useState([]);
    const objectRef = React.useRef();
    const [editMarkersMode, setEditMarkersMode] = useState(false)
    const [areaCalculated, setAreaCalculated] = useState(0);
    const [distanceCalculated, setDistanceCalculated] = useState(0)
    const [isModelLoaded, setIsModelLoaded] = useState(false);
    const [models, setModels] = useState([]);
    const [terrains, setTerrains] = useState([]);
    const [currentTerrainMarkers, setCurrentTerrainMarkers] = useState([]);
    const [allTerrains, setAllTerrains] = useState([]);
    const [selectedTerrain, setSelectedTerrain] = useState(null);
    const [currentModelUrl, setCurrentModelUrl] = useState(null);
    const [currentModelId, setCurrentModelId] = useState(null);
    const [showTerrains, setShowTerrains] = useState(true);
    const [isPublish, setIsPublish] = useState(true);
    const [projectInfo, setProjectInfo] = useState(null)
    const [pjname, setPjname] = useState(null)
    const [cameraView, setCameraView] = useState(0);
    const [isLoadingScreenVisible, setIsLoadingScreenVisible] = useState(true);
    const [isSafariMobile, setIsSafariMobile] = useState(false);
    const [isInstagramBrowser, setIsInstagramBrowser] = useState(false);
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
    useEffect(() => {
        const onUp = () => setIsOnline(true);
        const onDown = () => setIsOnline(false);
        window.addEventListener('online', onUp);
        window.addEventListener('offline', onDown);
        return () => {
            window.removeEventListener('online', onUp);
            window.removeEventListener('offline', onDown);
        };
    }, []);
    const [photo360Url, setPhoto360Url] = useState(null);
    const [view360Markers, setView360Markers] = useState([]);
    const [addView360Mode, setAddView360Mode] = useState(false);
    const [isPhoto360ModalOpen, setIsPhoto360ModalOpen] = useState(false);
    const [activeTerrainForDetail, setActiveTerrainForDetail] = useState(null);
    const [terrainAreasMap, setTerrainAreasMap] = useState({});
    const [currentIndexModel, setCurrentIndexModel] = useState(0);
    const [cameraState, setCameraState] = useState(null);
    const [isUserControlling, setIsUserControlling] = useState(false);
    const [lastCameraView, setLastCameraView] = useState(0);
    const orbitControlsRef = React.useRef();
    const lastOrbitTargetRef = React.useRef(null);

    const handleExitFreeView = useCallback(() => {
        if (typeof document !== 'undefined' && document.pointerLockElement) {
            document.exitPointerLock?.();
        }
        if (orbitControlsRef.current?.object) {
            const cam = orbitControlsRef.current.object;
            const dir = new THREE.Vector3();
            cam.getWorldDirection(dir);
            lastOrbitTargetRef.current = cam.position.clone().addScaledVector(dir, 30);
        }
        setCurrentView('3d');
    }, []);
    const compassRef = React.useRef(null);
    const minimapRadarRef = React.useRef(null);
    const captureSnapshotRef = React.useRef(null);
    const [modelBounds, setModelBounds] = useState(null);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [pdfPreview, setPdfPreview] = useState(null);

    const handleClosePdfPreview = useCallback(() => {
        setPdfPreview(prev => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return null;
        });
    }, []);

    const handleDownloadPdfPreview = useCallback(() => {
        if (!pdfPreview?.doc) return;
        pdfPreview.doc.save(pdfPreview.fileName);
        toast.success("Plano descargado con éxito");
    }, [pdfPreview]);

    // Liberar la URL temporal del PDF al desmontar
    const pdfPreviewUrlRef = React.useRef(null);
    useEffect(() => {
        pdfPreviewUrlRef.current = pdfPreview?.url || null;
    }, [pdfPreview]);
    useEffect(() => {
        return () => {
            if (pdfPreviewUrlRef.current) URL.revokeObjectURL(pdfPreviewUrlRef.current);
        };
    }, []);
    const [northOffset, setNorthOffset] = useState(0);
    const [originalNorthOffset, setOriginalNorthOffset] = useState(0);

    const cameraTweenRef = React.useRef(null);

    // Reorientar suavemente la cámara hacia el Norte real sincronizado (northOffset)
    const handleResetNorth = useCallback(() => {
        if (!orbitControlsRef.current) return;
        const controls = orbitControlsRef.current;
        const camera = controls.object;
        const target = controls.target;

        if (controls.enabled === false) {
            // En vista libre (primera persona), rotar en el sitio hacia el Norte real
            const rad = (normalizeDegrees(northOffset) * Math.PI) / 180;
            const lookTarget = new THREE.Vector3(
                camera.position.x + Math.sin(rad) * 20,
                camera.position.y,
                camera.position.z - Math.cos(rad) * 20
            );
            camera.lookAt(lookTarget);
            return;
        }

        if (cameraTweenRef.current) {
            cameraTweenRef.current.kill();
            cameraTweenRef.current = null;
        }
        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);

        const rawDist = Math.hypot(camera.position.x - target.x, camera.position.z - target.z);
        const horizontalDist = Math.max(rawDist, 0.01);
        const startAzimuthDeg = getCameraWorldAzimuthDeg(camera);
        const targetAzimuthDeg = normalizeDegrees(northOffset);
        const deltaDeg = ((targetAzimuthDeg - startAzimuthDeg) % 360 + 540) % 360 - 180;

        const proxy = { t: 0 };
        cameraTweenRef.current = gsap.to(proxy, {
            t: 1,
            duration: 0.8,
            ease: "power2.out",
            onUpdate: () => {
                const currentDeg = startAzimuthDeg + deltaDeg * proxy.t;
                const rad = (currentDeg * Math.PI) / 180;
                camera.position.x = target.x - horizontalDist * Math.sin(rad);
                camera.position.z = target.z + horizontalDist * Math.cos(rad);
                camera.lookAt(target);
                controls.update();
            }
        });
    }, [northOffset]);

    // Cálculo dinámico del Bounding Box y escala para el Minimapa 2D
    const minimapBounds = useMemo(() => {
        const list = (allTerrains && allTerrains.length > 0) ? allTerrains : terrains;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

        if (list && list.length > 0) {
            list.forEach(t => {
                (t.markers || []).forEach(m => {
                    const x = Array.isArray(m?.position) ? m.position[0] : (m?.x ?? m?.[0]);
                    const z = Array.isArray(m?.position) ? m.position[2] : (m?.z ?? m?.[2]);
                    if (typeof x === 'number' && typeof z === 'number') {
                        if (x < minX) minX = x;
                        if (x > maxX) maxX = x;
                        if (z < minZ) minZ = z;
                        if (z > maxZ) maxZ = z;
                    }
                });
            });
        }

        if (minX !== Infinity && maxX !== -Infinity) {
            const width = Math.max(maxX - minX, 1);
            const depth = Math.max(maxZ - minZ, 1);
            const scale = Math.min(140 / width, 140 / depth);
            return {
                minX, maxX, minZ, maxZ,
                centerX: (minX + maxX) / 2,
                centerZ: (minZ + maxZ) / 2,
                width, depth,
                scale
            };
        }

        if (modelBounds) {
            const width = Math.max(modelBounds.width, 1);
            const depth = Math.max(modelBounds.depth, 1);
            // Escalar a 140px sobre el lienzo de 200x200 para que la planta general coincida a escala real con el modelo
            const scale = Math.min(140 / width, 140 / depth);
            return {
                ...modelBounds,
                width,
                depth,
                scale
            };
        }

        return {
            centerX: 0,
            centerZ: 0,
            width: 100,
            depth: 100,
            scale: 1.4
        };
    }, [allTerrains, terrains, modelBounds]);

    // Teletransporte fluido ubicando directamente el foco (controls.target) en (targetX, targetZ)
    // con interpolación atómica sincronizada para evitar giros o saltos en la brújula
    const handleMinimapTeleport = useCallback((targetX, targetZ) => {
        if (!orbitControlsRef.current) return;
        const controls = orbitControlsRef.current;
        const camera = controls.object;

        const currentAzimuthRad = (getCameraWorldAzimuthDeg(camera) * Math.PI) / 180;
        const ux = Math.sin(currentAzimuthRad);
        const uz = -Math.cos(currentAzimuthRad);

        if (cameraTweenRef.current) {
            cameraTweenRef.current.kill();
            cameraTweenRef.current = null;
        }
        gsap.killTweensOf(camera.position);
        gsap.killTweensOf(controls.target);

        if (controls.enabled === false) {
            // Vista libre: mover la cámara directamente a la posición del puntero
            cameraTweenRef.current = gsap.to(camera.position, {
                x: targetX,
                z: targetZ,
                duration: 1.0,
                ease: "power2.inOut"
            });
            return;
        }

        const startTargetX = controls.target.x;
        const startTargetY = controls.target.y;
        const startTargetZ = controls.target.z;
        const startCamX = camera.position.x;
        const startCamY = camera.position.y;
        const startCamZ = camera.position.z;

        const rawHorizDist = Math.hypot(startTargetX - startCamX, startTargetZ - startCamZ);

        let endTargetY = startTargetY;
        let endCamX;
        let endCamY = startCamY;
        let endCamZ;

        if (rawHorizDist < 0.05) {
            // Vista en planta (cenital): colocar cámara y target verticalmente sobre el punto preservando el rumbo
            endCamX = targetX - ux * 0.01;
            endCamZ = targetZ - uz * 0.01;
        } else {
            // En vista 3D / Isométrica: ubicar el foco (controls.target) en (targetX, targetZ)
            // y posicionar la cámara enfocando ese punto desde una distancia cercana sin alterar su rumbo
            const modelSpan = Math.max(modelBounds?.width || 60, modelBounds?.depth || 60);
            const focusDist = Math.min(Math.max(rawHorizDist, modelSpan * 0.12, 4), modelSpan * 0.35);
            endTargetY = modelBounds?.centerY ?? startTargetY;
            const currentHeightOffset = Math.max(startCamY - startTargetY, modelSpan * 0.15, 5);
            const clampedHeightOffset = Math.min(currentHeightOffset, modelSpan * 0.45);
            endCamY = endTargetY + clampedHeightOffset;
            endCamX = targetX - ux * focusDist;
            endCamZ = targetZ - uz * focusDist;
        }

        const proxy = { t: 0 };
        cameraTweenRef.current = gsap.to(proxy, {
            t: 1,
            duration: 1.0,
            ease: "power2.inOut",
            onUpdate: () => {
                const p = proxy.t;
                controls.target.set(
                    startTargetX + (targetX - startTargetX) * p,
                    startTargetY + (endTargetY - startTargetY) * p,
                    startTargetZ + (targetZ - startTargetZ) * p
                );
                camera.position.set(
                    startCamX + (endCamX - startCamX) * p,
                    startCamY + (endCamY - startCamY) * p,
                    startCamZ + (endCamZ - startCamZ) * p
                );
                controls.update();
            }
        });
    }, [modelBounds]);
    const isInitialLoadRef = React.useRef(true);
    const fullyLoadedModelsRef = React.useRef(new Set());
    const transformControlsRef = React.useRef();
    const [selectedMarkerObj, setSelectedMarkerObj] = useState(null);
    const [background360, setBackground360] = useState(null);
    const [currentView, setCurrentView] = useState('3d');
    const [background360Rotation, setBackground360Rotation] = useState(0);
    const [originalBackground360Rotation, setOriginalBackground360Rotation] = useState(0);
    const [background360RotationX, setBackground360RotationX] = useState(0);
    const [originalBackground360RotationX, setOriginalBackground360RotationX] = useState(0);
    const [isSwitchingModel, setIsSwitchingModel] = useState(false);
    const [isWireframe, setIsWireframe] = useState(false);
    const [isElevationMode, setIsElevationMode] = useState(false);
    const [isAutoRotate, setIsAutoRotate] = useState(false);
    const [showBackground360, setShowBackground360] = useState(true);
    const [heightBounds, setHeightBounds] = useState({ min: 0, max: 1 });
    const [isEditingMode, setIsEditingMode] = useState(false);
    const [editMarkerType, setEditMarkerType] = useState('area');
    const [distanceMarkers, setDistanceMarkers] = useState([]);
    const [isQuickMeasuring, setIsQuickMeasuring] = useState(false);
    const [originalTerrains, setOriginalTerrains] = useState([]);
    const [originalView360Markers, setOriginalView360Markers] = useState([]);
    const [isAdd360ModalOpen, setIsAdd360ModalOpen] = useState(false);
    const [pending360Position, setPending360Position] = useState(null);
    const [new360Label, setNew360Label] = useState("");
    const [new360File, setNew360File] = useState(null);
    const [isUploading360, setIsUploading360] = useState(false);
    const [defaultCamera, setDefaultCamera] = useState(null);
    const [originalDefaultCamera, setOriginalDefaultCamera] = useState(null);

    // Estados de curvas de nivel, modo plano técnico y capas catastrales (Antioquia)
    const [showContours, setShowContours] = useState(false);
    const [contourInterval, setContourInterval] = useState(2);
    const [isBlueprintMode, setIsBlueprintMode] = useState(false);
    const [isLayersPanelOpen, setIsLayersPanelOpen] = useState(false);
    const [showCadastral, setShowCadastral] = useState(false);
    const [cadastralSnapshot, setCadastralSnapshot] = useState(null);
    const [cadastralGeoAnchor, setCadastralGeoAnchor] = useState(null);
    const [cadastralVisibility, setCadastralVisibility] = useState({
        parcels: true,
        constructions: true,
        officialContours: false,
        roads: false,
        streams: false,
        labels: true,
    });
    const [selectedParcel, setSelectedParcel] = useState(null);
    const loadedCadastralIdRef = React.useRef(null);
    const cadastralFallbackAnchorRef = React.useRef(null);

    const [isStreamingHighRes, setIsStreamingHighRes] = useState(false);
    const [streamingProgress, setStreamingProgress] = useState(0);
    const [loadingProgress, setLoadingProgress] = useState(0);
    const [loadingBytesInfo, setLoadingBytesInfo] = useState(null);
    const activeLoadTokenRef = React.useRef(0);

    // Función profunda para liberar RAM / VRAM de ThreeJS
    const disposeGLTF = (currentGltf, clearCache = false) => {
        if (!currentGltf || !currentGltf.scene) return;

        currentGltf.scene.traverse((node) => {
            if (node.isMesh) {
                // Liberar geometría
                if (node.geometry) {
                    node.geometry.dispose();
                }

                // Liberar materiales y texturas
                if (node.material) {
                    const materials = Array.isArray(node.material) ? node.material : [node.material];

                    materials.forEach((material) => {
                        // Limpiar texturas en mapas
                        ['map', 'lightMap', 'bumpMap', 'normalMap', 'specularMap', 'envMap', 'alphaMap', 'aoMap', 'displacementMap', 'emissiveMap', 'metalnessMap', 'roughnessMap'].forEach((mapName) => {
                            if (material[mapName]) {
                                material[mapName].dispose();
                            }
                        });

                        material.dispose();
                    });
                }
            }
        });

        // Solo limpiar caché global cuando se indique explícitamente (al desmontar)
        if (clearCache && THREE.Cache && THREE.Cache.enabled) {
            THREE.Cache.clear();
        }
    };

    // Función para aplicar optimizaciones de renderizado (soporta KTX2 GPU-compressed y texturas estándar)
    const preprocessLoadedGltf = (gltfLoaded) => {
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
        const isMobile = isSafariMobile || isInstagramBrowser || /Mobi|Android|iPad|iPhone|iPod/i.test(ua) || (typeof window !== 'undefined' && window.innerWidth < 768);

        console.log("Applying visualizer optimizations to loaded GLTF...");
        gltfLoaded.scene.traverse((node) => {
            if (node.isMesh) {
                node.frustumCulled = true;
                node.castShadow = false;
                node.receiveShadow = false;
                
                // Deshabilitar actualización automática de matriz para objetos estáticos
                node.matrixAutoUpdate = false;
                node.updateMatrix();

                if (node.material) {
                    const materials = Array.isArray(node.material) ? node.material : [node.material];
                    materials.forEach(material => {
                        material.shadowSide = null;

                        const optimizeTexture = (tex) => {
                            if (tex) {
                                if (tex.isCompressedTexture) {
                                    // Texturas KTX2 (Basis Universal) ya vienen comprimidas en VRAM con mipmaps por hardware
                                    tex.anisotropy = 4;
                                    tex.minFilter = (tex.mipmaps && tex.mipmaps.length > 1)
                                        ? THREE.LinearMipmapLinearFilter
                                        : THREE.LinearFilter;
                                    tex.magFilter = THREE.LinearFilter;
                                } else {
                                    tex.anisotropy = 4;
                                    tex.minFilter = THREE.LinearMipmapLinearFilter;
                                    tex.magFilter = THREE.LinearFilter;
                                    tex.generateMipmaps = true;
                                }
                            }
                        };
                        optimizeTexture(material.map);
                        optimizeTexture(material.emissiveMap);
                        optimizeTexture(material.normalMap);
                        optimizeTexture(material.roughnessMap);
                        optimizeTexture(material.metalnessMap);
                        optimizeTexture(material.aoMap);
                    });
                }
            }
        });
        return gltfLoaded;
    };

    const resolveModelUrls = useCallback((modelObj) => {
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
        const isMobile = isSafariMobile || isInstagramBrowser || /Mobi|Android|iPad|iPhone|iPod/i.test(ua) || (typeof window !== 'undefined' && window.innerWidth < 768);
        const modelData = modelObj?.model || {};
        const highUrl = (isMobile && modelData.mobileUrl) ? modelData.mobileUrl : modelData.url;
        const previewUrl = (modelData.previewUrl && modelData.previewUrl !== highUrl) ? modelData.previewUrl : null;
        return { highUrl, previewUrl, isMobile };
    }, [isSafariMobile, isInstagramBrowser]);

    // const changeCameraView = useCameraView(); // Usa el hook personalizado

    //search Params to validate info
    const searchParams = useSearchParams();
    const router = useRouter();
    const idProyect = decrypt(searchParams.get("id"));

    const { data: session } = useSession();

    const handleCameraViewChange = () => {
        setCameraView((prevView) => (prevView + 1) % 5); // Cambia entre 0, 1, 2 y 3
        setIsUserControlling(false);
    };

    // Función para capturar el estado actual de la cámara
    const captureCurrentCameraState = () => {
        if (orbitControlsRef.current) {
            const controls = orbitControlsRef.current;
            const camera = controls.object;

            const state = {
                position: camera.position.clone(),
                target: controls.target.clone(),
                zoom: camera.zoom,
                cameraView: lastCameraView,
                isUserControlling: isUserControlling,
                // Si usas perspectiva:
                fov: camera.fov,
                near: camera.near,
                far: camera.far
            };

            setCameraState(state);
            return state;
        }
        return null;
    };

    const restoreCameraState = (state) => {
        if (state && orbitControlsRef.current) {
            const controls = orbitControlsRef.current;
            const camera = controls.object;

            // Restaurar siempre la posición y el target exactos de la cámara
            camera.position.copy(state.position);
            controls.target.copy(state.target);

            if (state.zoom) camera.zoom = state.zoom;
            if (state.fov && camera.isPerspectiveCamera) {
                camera.fov = state.fov;
                camera.near = state.near;
                camera.far = state.far;
            }

            camera.updateProjectionMatrix();
            controls.update();

            // Mantener los estados de control y vista previos
            setIsUserControlling(state.isUserControlling);
            setCameraView(state.cameraView);
        }
    };


    const toggleTerrains = () => {
        setShowTerrains((prev) => !prev);
        setSelectedMarker(null);
        setSelectedTerrain(null);
    }

    const handleAddTerrain = () => {
        if (currentTerrainMarkers.length > 2) {
            const newTerrain = {
                id: terrains.length + 1, // ID único para el terreno
                name: `Terreno ${terrains.length + 1}`,
                status: "disponible",
                type: "default", // Puedes cambiar esto para permitir al usuario seleccionar el tipo
                markers: currentTerrainMarkers, // Marcadores del terreno
            };
            setTerrains((prevTerrains) => [...prevTerrains, newTerrain]); // Añadir el terreno
            setCurrentTerrainMarkers([]); // Limpiar los marcadores actuales

            // Actualizar allTerrains
            setAllTerrains((prevAllTerrains) => [...prevAllTerrains, newTerrain]);

            // Llamar a handleResetMarkers
            handleResetMarkers();

            // Desactivar colocación de puntos por error
            setEditMarkersMode(false);
        }
    };

    const handleEditMarkersMode = (event) => {
        event.preventDefault();
        setEditMarkersMode((prevMode) => !prevMode);

    };

    const handleResetMarkers = () => {
        setMarkers([]);
    };

    const handleAddMarker = (position) => {

        console.log('Marker added at:', position);
        // Lógica para añadir el marcador visualmente

        const newMarker = {
            id: currentTerrainMarkers.length + 1,
            position,
            label: `Punto ${currentTerrainMarkers.length + 1}`,
        };

        setCurrentTerrainMarkers((prevMarkers) => [...prevMarkers, newMarker]);

        // Calcular distancia entre dos markers
        if (currentTerrainMarkers.length > 0) {
            const lastMarkerPosition = new THREE.Vector3(...currentTerrainMarkers[currentTerrainMarkers.length - 1].position);
            const newMarkerPosition = new THREE.Vector3(...position);
            const distance = lastMarkerPosition.distanceTo(newMarkerPosition);
            // console.log('Distancia entre el último marcador y el nuevo:', distance);
            setDistanceCalculated(distance);
        }

        // Añadir el nuevo marcador al estado
        setMarkers((prevMarkers) => [...prevMarkers, newMarker]);
    };

    const handleAddDistanceMarker = (position) => {
        const newMarker = {
            id: Date.now(),
            position,
            label: `M ${distanceMarkers.length >= 2 ? 1 : distanceMarkers.length + 1}`,
        };

        if (distanceMarkers.length >= 2) {
            setDistanceMarkers([newMarker]);
        } else {
            setDistanceMarkers(prev => {
                const updated = [...prev, newMarker];
                if (updated.length === 2) {
                    if (isQuickMeasuring) {
                        setIsQuickMeasuring(false);
                    } else {
                        setEditMarkersMode(false);
                    }
                }
                return updated;
            });
        }
    };

    const handleToggleQuickMeasure = useCallback(() => {
        if (isQuickMeasuring) {
            setIsQuickMeasuring(false);
            setDistanceMarkers([]);
        } else {
            setDistanceMarkers([]);
            setIsAutoRotate(false);
            setIsQuickMeasuring(true);
        }
    }, [isQuickMeasuring]);

    const quickMeasuredDistance = useMemo(() => {
        if (distanceMarkers.length < 2) return null;
        const p1 = new THREE.Vector3(...distanceMarkers[0].position);
        const p2 = new THREE.Vector3(...distanceMarkers[1].position);
        return p1.distanceTo(p2);
    }, [distanceMarkers]);

    useEffect(() => {
        if (!isQuickMeasuring && (isEditingMode || distanceMarkers.length === 0)) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsQuickMeasuring(false);
                setDistanceMarkers([]);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isQuickMeasuring, isEditingMode, distanceMarkers.length]);

    const changeLight = () => {
        setLight(prevLight => prevLight === 'sunset' ? 'lobby' : 'sunset')
    }

    // Función para recibir el área calculada desde AreaVisual
    const handleAreaCalculated = (calculatedArea) => {
        setAreaCalculated(calculatedArea);
    };

    const handleTerrainAreaCalculated = (terrainId, calculatedArea) => {
        setTerrainAreasMap(prev => ({
            ...prev,
            [terrainId]: (calculatedArea === 3.333 ? 3.333 : calculatedArea).toFixed(1)
        }));
        setAreaCalculated(calculatedArea);
    };

    // Se valida si el navegador es Safari en iOS para evitar problemas de carga
    const checkIsSafariOnIOS = () => {
        if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

        const ua = navigator.userAgent;
        const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
        const isSafari = /Safari/.test(ua) && !/Chrome/.test(ua) && !/CriOS/.test(ua);
        const isInstagramBrowser = /Instagram/.test(ua);

        return {
            isSafariMobile: isIOS && isSafari,
            isInstagramBrowser: isIOS && isInstagramBrowser,
        };
    };

    useEffect(() => {
        const info = checkIsSafariOnIOS();
        setIsSafariMobile(Boolean(info?.isSafariMobile));
        setIsInstagramBrowser(Boolean(info?.isInstagramBrowser));
    }, []);

    useEffect(() => {
        THREE.Cache.enabled = true;
        return () => {
            THREE.Cache.clear();
            THREE.Cache.enabled = false;
        };
    }, []);

    // console.log('info:', projectInfo);

    // traer todos los modelos del proyecto
    useEffect(() => {
        const fetchModels = async () => {
            try {
                const response = await axios.get(`/api/controllers/models_/${idProyect}/allmodels?t=${Date.now()}`);
                console.log("Fetched models:", response.data);

                if (response.data && response.data.length > 0) {
                    setModels(response.data);

                    const queryIndexStr = searchParams.get("modelIndex");
                    let safeIndex = 0;

                    if (queryIndexStr !== null && queryIndexStr !== undefined && queryIndexStr !== '') {
                        const parsed = parseInt(queryIndexStr, 10);
                        safeIndex = (isNaN(parsed) || parsed < 0 || parsed >= response.data.length) ? 0 : parsed;
                    } else {
                        const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
                        const isMobileDevice = isSafariMobile || isInstagramBrowser || /Mobi|Android|iPad|iPhone|iPod/i.test(ua) || (typeof window !== 'undefined' && window.innerWidth < 768);

                        if (isMobileDevice) {
                            // En móvil: buscar modelo que sea explícitamente para móvil en la línea de tiempo
                            const mobileIdx = response.data.findIndex(m => {
                                const name = (m.name || '').toLowerCase();
                                const url = (m.model?.url || '').toLowerCase();
                                return name.includes('mobile') || name.includes('móvil') || url.includes('-mobile') || url.includes('mobile');
                            });
                            if (mobileIdx !== -1) {
                                safeIndex = mobileIdx;
                            } else {
                                const withMobUrlIdx = response.data.findIndex(m => Boolean(m.model?.mobileUrl));
                                safeIndex = withMobUrlIdx !== -1 ? withMobUrlIdx : 0;
                            }
                        } else {
                            // En PC / Desktop: preferir modelo High / PC si están separados en la línea de tiempo
                            const highIdx = response.data.findIndex(m => {
                                const name = (m.name || '').toLowerCase();
                                const url = (m.model?.url || '').toLowerCase();
                                return (name.includes('high') || url.includes('-high') || name.includes('pc')) &&
                                       !name.includes('mobile') && !url.includes('mobile') &&
                                       !name.includes('preview') && !url.includes('preview');
                            });
                            if (highIdx !== -1) {
                                safeIndex = highIdx;
                            } else {
                                const stdIdx = response.data.findIndex(m => {
                                    const name = (m.name || '').toLowerCase();
                                    const url = (m.model?.url || '').toLowerCase();
                                    return !name.includes('mobile') && !url.includes('mobile') &&
                                           !name.includes('preview') && !url.includes('preview');
                                });
                                safeIndex = stdIdx !== -1 ? stdIdx : 0;
                            }
                        }
                    }

                    setCurrentIndexModel(safeIndex);
                    setcurrentModel(response.data[safeIndex]);
                    setBackground360(response.data[safeIndex]?.background360 || null);

                    if (response.data[safeIndex]?.terrains) {
                        setTerrains(response.data[safeIndex].terrains);
                        setAllTerrains(response.data[safeIndex].terrains);
                    } else {
                        setTerrains([]);
                        setAllTerrains([]);
                    }

                    if (response.data[safeIndex]?.defaultCamera) {
                        setDefaultCamera(response.data[safeIndex].defaultCamera);
                        setOriginalDefaultCamera(response.data[safeIndex].defaultCamera);
                    } else {
                        setDefaultCamera(null);
                        setOriginalDefaultCamera(null);
                    }

                    if (response.data[safeIndex]?.background360Rotation !== undefined) {
                        setBackground360Rotation(response.data[safeIndex].background360Rotation);
                        setOriginalBackground360Rotation(response.data[safeIndex].background360Rotation);
                    } else {
                        setBackground360Rotation(0);
                        setOriginalBackground360Rotation(0);
                    }

                    if (response.data[safeIndex]?.background360RotationX !== undefined) {
                        setBackground360RotationX(response.data[safeIndex].background360RotationX);
                        setOriginalBackground360RotationX(response.data[safeIndex].background360RotationX);
                    } else {
                        setBackground360RotationX(0);
                        setOriginalBackground360RotationX(0);
                    }

                    if (response.data[safeIndex]?.northOffset !== undefined) {
                        setNorthOffset(response.data[safeIndex].northOffset);
                        setOriginalNorthOffset(response.data[safeIndex].northOffset);
                    } else {
                        setNorthOffset(0);
                        setOriginalNorthOffset(0);
                    }

                    // Inicializa photo360Url con la URL del primer marcador 360 si existe
                    if (response.data[safeIndex]?.markers?.length > 0) {
                        console.log("Cargando marcadores desde BD:", response.data[safeIndex].markers);
                        setView360Markers(response.data[safeIndex].markers);
                        setOriginalView360Markers(response.data[safeIndex].markers);
                    } else {
                        setView360Markers([]);
                        setOriginalView360Markers([]);
                    }
                }
            } catch (error) {
                console.error("Error fetching models:", error);
            }
        };

        fetchModels();
    }, [idProyect]);

    const handleNextModel = (event) => {
        event.preventDefault();
        if (currentIndexModel < models.length - 1) {
            const nextIndex = currentIndexModel + 1;
            setCurrentIndexModel(nextIndex);
            setcurrentModel(models[nextIndex]);
            loadModel(models[nextIndex])


        }
    };

    const handlePreviousModel = (event) => {
        event.preventDefault();
        if (currentIndexModel > 0) {
            const prevIndex = currentIndexModel - 1;
            setCurrentIndexModel(prevIndex);
            setcurrentModel(models[prevIndex]);
            loadModel(models[prevIndex]);


        }
    };

    const handleSelectModel = (index) => {
        if (index !== currentIndexModel) {
            setCurrentIndexModel(index);
            setcurrentModel(models[index]);
            loadModel(models[index]);
        }
    };


    // useEffect para obtener el proyecto y modelo
    useEffect(() => {
        const getModel = async () => {
            try {
                const response = await axios.get(`/api/controllers/visualizer/${idProyect}?t=${Date.now()}`)

                if (response.data != undefined) {
                    if (response.data.proyect) {
                        setProjectInfo(response.data.proyect)
                    }
                }
            } catch (error) {
                console.log(error);
            }
        };




        //save analytics from views
        const saveAnalyticsPerView = async () => {
            if (window.location.hostname === "localhost") return;

            try {
                const fecth = await axios.post(`/api/controllers/analytics`, {
                    idProyect: idProyect,
                });

                if (fecth.status != 200) {
                    console.error("Error al guardar la información de Analytics");
                }
            } catch (error) {
                console.log("Error en el servidor");
            }
        }

        getModel();
        saveAnalyticsPerView();

    }, [idProyect])

    // Si se abre en la PWA instalada con conexión y el proyecto está guardado offline,
    // actualizar automáticamente sus datos/modelo 3D y limpiar cualquier versión modificada
    useEffect(() => {
        if (!idProyect || !models || models.length === 0) return;
        if (!isStandalonePwa() || !navigator.onLine) return;
        syncOfflineProjectIfDownloaded(idProyect, projectInfo, models);
    }, [idProyect, projectInfo, models]);

    useEffect(() => {
        isInitialLoadRef.current = true;
    }, [idProyect]);

    // Helper para posicionar la cámara inicial con precisión sin saltos
    const applyInitialCamera = useCallback((customBounds) => {
        if (!orbitControlsRef.current) return false;
        const controls = orbitControlsRef.current;
        const camera = controls.object;
        const boundsToUse = customBounds || modelBounds;

        if (currentModel?.defaultCamera?.position?.length === 3) {
            const { position, target } = currentModel.defaultCamera;
            camera.position.set(position[0], position[1], position[2]);
            if (target && target.length === 3) {
                controls.target.set(target[0], target[1], target[2]);
                camera.lookAt(target[0], target[1], target[2]);
            }
        } else if (boundsToUse) {
            const span = Math.max(boundsToUse.width, boundsToUse.depth, 20);
            const rad = (normalizeDegrees(currentModel?.northOffset || 0) * Math.PI) / 180;
            const dist = span * 0.45;
            controls.target.set(boundsToUse.centerX, boundsToUse.centerY || 0, boundsToUse.centerZ);
            camera.position.set(
                boundsToUse.centerX - dist * Math.sin(rad),
                (boundsToUse.maxY || 10) + span * 0.45,
                boundsToUse.centerZ + dist * Math.cos(rad)
            );
            camera.lookAt(boundsToUse.centerX, boundsToUse.centerY || 0, boundsToUse.centerZ);
        } else {
            return false;
        }

        camera.updateProjectionMatrix();
        controls.update();
        controls.saveState?.();
        return true;
    }, [currentModel, modelBounds]);

    // Helper para aplicar metadatos del modelo y calcular sus límites
    const applyModelMetadata = useCallback((modelObj, sceneObj, targetUrl) => {
        const computedBounds = computeModelBoundsAndFootprint(sceneObj);
        if (computedBounds) {
            setHeightBounds({ min: computedBounds.minY, max: computedBounds.maxY });
            setModelBounds(computedBounds);
        }

        setIsModelLoaded(true);

        // Alinear cámara ANTES de ocultar pantalla de carga ÚNICAMENTE en la carga inicial del visualizador
        if (isInitialLoadRef.current) {
            let tries = 0;
            const settleCameraAndReveal = () => {
                const applied = applyInitialCamera(computedBounds);
                if (applied || tries >= 8) {
                    isInitialLoadRef.current = false;
                    setTimeout(() => {
                        setIsLoadingScreenVisible(false);
                    }, 40);
                } else {
                    tries++;
                    setTimeout(settleCameraAndReveal, 40);
                }
            };
            settleCameraAndReveal();
        } else {
            // Al navegar entre modelos (ant-sig): mantener la cámara en el mismo punto exacto
            setIsLoadingScreenVisible(false);
        }
        setCurrentModelUrl(targetUrl);
        setCurrentModelId(modelObj.key || modelObj._id);
        setPjname(modelObj.name);
        setBackground360(modelObj.background360 || null);

        if (modelObj.background360Rotation !== undefined) {
            setBackground360Rotation(modelObj.background360Rotation);
            setOriginalBackground360Rotation(modelObj.background360Rotation);
        } else {
            setBackground360Rotation(0);
            setOriginalBackground360Rotation(0);
        }

        if (modelObj.background360RotationX !== undefined) {
            setBackground360RotationX(modelObj.background360RotationX);
            setOriginalBackground360RotationX(modelObj.background360RotationX);
        } else {
            setBackground360RotationX(0);
            setOriginalBackground360RotationX(0);
        }

        if (modelObj.northOffset !== undefined) {
            setNorthOffset(modelObj.northOffset);
            setOriginalNorthOffset(modelObj.northOffset);
        } else {
            setNorthOffset(0);
            setOriginalNorthOffset(0);
        }

        if (modelObj.terrains && modelObj.terrains.length > 0) {
            setTerrains(modelObj.terrains);
            setAllTerrains(modelObj.terrains);
        } else {
            setTerrains([]);
            setAllTerrains([]);
        }

        if (modelObj.markers && modelObj.markers.length > 0) {
            setView360Markers(modelObj.markers);
            setOriginalView360Markers(modelObj.markers);
        } else {
            setView360Markers([]);
            setOriginalView360Markers([]);
        }

        if (modelObj.defaultCamera) {
            setDefaultCamera(modelObj.defaultCamera);
            setOriginalDefaultCamera(modelObj.defaultCamera);
        } else {
            setDefaultCamera(null);
            setOriginalDefaultCamera(null);
        }
    }, []);

    // Carga progresiva en 2 etapas (Preview instantáneo -> Modelo HD/KTX2 en segundo plano) o directa
    const executeModelLoad = useCallback((modelObj, onFirstStageReady) => {
        const { highUrl, previewUrl } = resolveModelUrls(modelObj);
        if (!highUrl) return;

        const loader = getGltfLoader();
        if (!loader) return;

        const loadToken = ++activeLoadTokenRef.current;
        setLoadingProgress(0);
        setLoadingBytesInfo(null);

        const handleInitialProgress = (xhr) => {
            if (activeLoadTokenRef.current !== loadToken) return;
            if (xhr && xhr.total > 0) {
                const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
                setLoadingProgress(pct);
                setLoadingBytesInfo({
                    loadedMB: (xhr.loaded / 1048576).toFixed(2),
                    totalMB: (xhr.total / 1048576).toFixed(2)
                });
            }
        };

        const loadHighResStage = (isBackgroundSwap) => {
            if (isBackgroundSwap) {
                setIsStreamingHighRes(true);
                setStreamingProgress(0);
            }
            loader.load(
                highUrl,
                (gltfHigh) => {
                    if (activeLoadTokenRef.current !== loadToken) {
                        disposeGLTF(gltfHigh, false);
                        return;
                    }
                    const optimizedHigh = preprocessLoadedGltf(gltfHigh);
                    fullyLoadedModelsRef.current.add(highUrl);
                    setGltf((prevGltf) => {
                        if (prevGltf && prevGltf !== optimizedHigh) {
                            setTimeout(() => disposeGLTF(prevGltf, false), 120);
                        }
                        return optimizedHigh;
                    });

                    if (isBackgroundSwap) {
                        const computedBounds = computeModelBoundsAndFootprint(optimizedHigh.scene);
                        if (computedBounds) {
                            setHeightBounds({ min: computedBounds.minY, max: computedBounds.maxY });
                            setModelBounds(computedBounds);
                        }
                        setIsStreamingHighRes(false);
                        setStreamingProgress(100);
                    } else {
                        setIsStreamingHighRes(false);
                        applyModelMetadata(modelObj, optimizedHigh.scene, highUrl);
                        onFirstStageReady?.();
                    }
                },
                (xhr) => {
                    if (activeLoadTokenRef.current !== loadToken) return;
                    if (isBackgroundSwap) {
                        if (xhr && xhr.total > 0) {
                            setStreamingProgress(Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
                        }
                    } else {
                        handleInitialProgress(xhr);
                    }
                },
                (err) => {
                    console.error("Error cargando modelo de alta resolución:", err);
                    if (activeLoadTokenRef.current === loadToken) {
                        setIsStreamingHighRes(false);
                        setIsSwitchingModel(false);
                    }
                }
            );
        };

        const isAlreadyLoadedInHighRes = fullyLoadedModelsRef.current.has(highUrl);

        if (previewUrl && !isAlreadyLoadedInHighRes) {
            loader.load(
                previewUrl,
                (gltfPreview) => {
                    if (activeLoadTokenRef.current !== loadToken) {
                        disposeGLTF(gltfPreview, false);
                        return;
                    }
                    const optimizedPreview = preprocessLoadedGltf(gltfPreview);
                    setGltf((prevGltf) => {
                        if (prevGltf && prevGltf !== optimizedPreview) {
                            setTimeout(() => disposeGLTF(prevGltf, false), 120);
                        }
                        return optimizedPreview;
                    });
                    applyModelMetadata(modelObj, optimizedPreview.scene, highUrl);
                    onFirstStageReady?.();

                    // Iniciar streaming del modelo HD / KTX2 en segundo plano sin bloquear la interacción
                    loadHighResStage(true);
                },
                handleInitialProgress,
                (err) => {
                    console.warn("Preview falló, cargando versión principal directamente:", err);
                    if (activeLoadTokenRef.current === loadToken) {
                        loadHighResStage(false);
                    }
                }
            );
        } else {
            // Si el modelo ya se cargó en alta previamente (o no tiene preview),
            // Three.js ya tiene el archivo en memoria (THREE.Cache), por lo que carga
            // directamente en alta resolución sin parpadeo de preview y sin acumular VRAM.
            setIsStreamingHighRes(false);
            loadHighResStage(false);
        }
    }, [resolveModelUrls, applyModelMetadata]);

    // useEffect para cargar el modelo inicial con proyecto actual
    useEffect(() => {
        
        if (currentModel && !isModelLoaded) {
            const modelLocation = currentModel?.model;
            if (modelLocation && modelLocation.url) {
                executeModelLoad(currentModel);
            } else {
                alert("No existe modelo");
            }
        }

        if (session !== null && session !== undefined) setIsPublish(false);
    }, [currentModel, isModelLoaded, isSafariMobile, isInstagramBrowser, executeModelLoad, session]);

    // Aplicar cámara por defecto una vez cargado el modelo y los controles listos (fallback seguro)
    useEffect(() => {
        if (isModelLoaded && isInitialLoadRef.current) {
            applyInitialCamera();
        }
    }, [isModelLoaded, applyInitialCamera]);

    // Cargar snapshot catastral propio desde BD sin bloquear el modelo 3D
    const cadastralHasSnapshot = Boolean(currentModel?.cadastralConfig?.hasSnapshot);
    const cadastralLookupId = currentModel?.cadastralConfig?.snapshotId || currentModel?._id;
    cadastralFallbackAnchorRef.current = currentModel?.cadastralConfig?.geoAnchor || null;

    useEffect(() => {
        let active = true;
        if (!cadastralHasSnapshot || !cadastralLookupId) {
            loadedCadastralIdRef.current = null;
            setCadastralSnapshot(null);
            setCadastralGeoAnchor(null);
            setSelectedParcel(null);
            return () => { active = false; };
        }

        // Evitar doble fetch si handleCadastralSnapshotUpdated ya cargó este snapshot
        if (loadedCadastralIdRef.current === String(cadastralLookupId)) {
            return () => { active = false; };
        }

        axios
            .get(`/api/controllers/cadastral/${cadastralLookupId}?t=${Date.now()}`)
            .then((res) => {
                if (!active) return;
                const snap = res.data?.snapshot || null;
                loadedCadastralIdRef.current = snap?._id ? String(snap._id) : String(cadastralLookupId);
                setCadastralSnapshot(snap);
                setCadastralGeoAnchor(snap?.geoAnchor || cadastralFallbackAnchorRef.current || null);
                setSelectedParcel(null);
            })
            .catch((err) => {
                if (!active) return;
                console.warn('No se pudo cargar snapshot catastral:', err?.message);
            });

        return () => {
            active = false;
        };
    }, [cadastralHasSnapshot, cadastralLookupId]);

    const handleToggleContours = useCallback(() => {
        setShowContours((prev) => {
            const next = !prev;
            if (next) setIsLayersPanelOpen(true);
            return next;
        });
    }, []);

    useEffect(() => {
        const scene = gltf?.scene;
        if (!isModelLoaded || !scene) return;
        const shouldDim = (showCadastral || isBlueprintMode) && !isElevationMode;
        const factor = isBlueprintMode ? 0.52 : 0.62;
        const touched = [];

        scene.traverse((node) => {
            if (!node.isMesh || !node.material || node.userData?.isContourOverlay) return;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            mats.forEach((mat) => {
                if (!mat?.color) return;
                if (!mat.userData.__origColor) {
                    mat.userData.__origColor = mat.color.clone();
                }
                if (shouldDim) {
                    mat.color.copy(mat.userData.__origColor).multiplyScalar(factor);
                    touched.push(mat);
                } else {
                    mat.color.copy(mat.userData.__origColor);
                }
            });
        });

        return () => {
            touched.forEach((mat) => {
                if (mat?.color && mat.userData?.__origColor) {
                    mat.color.copy(mat.userData.__origColor);
                }
            });
        };
    }, [gltf, isModelLoaded, showCadastral, isBlueprintMode, isElevationMode]);

    const handleToggleCadastral = useCallback(() => {
        if (!cadastralSnapshot) {
            if (!isPublish) {
                setIsEditingMode(true);
                toast.info('Abre "Catastro Antioquia & Cota" en el panel derecho para vincular el predio.');
            } else {
                toast.info('Este proyecto aún no tiene un mapa catastral vinculado.');
            }
            return;
        }
        setShowCadastral((prev) => {
            const next = !prev;
            if (next) {
                setShowBackground360(false);
                setIsLayersPanelOpen(true);
            } else {
                setSelectedParcel(null);
            }
            return next;
        });
    }, [cadastralSnapshot, isPublish]);

    const handleToggleBlueprintMode = useCallback(() => {
        setIsBlueprintMode((prev) => {
            const next = !prev;
            if (next) {
                setIsAutoRotate(false);
                setCurrentView('plant');
                setShowContours(true);
                setShowBackground360(false);
                if (cadastralSnapshot) {
                    setShowCadastral(true);
                }
                setIsLayersPanelOpen(true);
            } else {
                setCurrentView('3d');
            }
            return next;
        });
    }, [cadastralSnapshot]);

    const handleToggleCadastralLayer = useCallback((layerKey) => {
        setCadastralVisibility((prev) => ({
            ...prev,
            [layerKey]: !prev[layerKey],
        }));
    }, []);

    const handleCadastralSnapshotUpdated = useCallback((snapshot) => {
        if (!snapshot) return;
        loadedCadastralIdRef.current = snapshot._id ? String(snapshot._id) : null;
        setCadastralSnapshot(snapshot);
        setCadastralGeoAnchor(snapshot.geoAnchor || null);
        setSelectedParcel(null);
        setShowBackground360(false);
        setShowCadastral(true);
        setIsLayersPanelOpen(true);

        const nextConfig = {
            hasSnapshot: true,
            snapshotId: snapshot._id,
            source: snapshot.source,
            sourceLabel: snapshot.sourceLabel,
            fetchedAt: snapshot.fetchedAt,
            parcelCount: snapshot.layers?.parcels?.length || 0,
            geoAnchor: snapshot.geoAnchor,
        };
        setModels((prev) => prev.map((m) => ({ ...m, cadastralConfig: nextConfig })));
        setcurrentModel((prev) => (prev ? { ...prev, cadastralConfig: nextConfig } : prev));
    }, []);

    const handleCadastralSnapshotDeleted = useCallback(() => {
        loadedCadastralIdRef.current = null;
        setCadastralSnapshot(null);
        setCadastralGeoAnchor(null);
        setSelectedParcel(null);
        setShowCadastral(false);
        const resetConfig = { hasSnapshot: false, snapshotId: null, parcelCount: 0 };
        setModels((prev) => prev.map((m) => ({ ...m, cadastralConfig: resetConfig })));
        setcurrentModel((prev) => (prev ? { ...prev, cadastralConfig: resetConfig } : prev));
    }, []);

    // Función para cargar un modelo específico sin dejar la escena en blanco
    const loadModel = (model) => {
        const currentCameraState = captureCurrentCameraState();

        if (model && model.model && model.model.url) {
            const { highUrl } = resolveModelUrls(model);

            if (highUrl === currentModelUrl && (model.key || model._id) === currentModelId) {
                console.log("El modelo ya está cargado.");
                return;
            }

            setSelectedMarker(null);
            setIsSwitchingModel(true);

            executeModelLoad(model, () => {
                setIsSwitchingModel(false);
                if (currentCameraState) {
                    restoreCameraState(currentCameraState);
                }
                console.log('Modelo cargado correctamente. ID:', model.key || model._id);
            });
        } else {
            console.error("Estructura del modelo inválida o URL no definida", model);
        }
    };

    // Pre-cargar imágenes 360 solo DESPUÉS de que el modelo 3D y el streaming HD hayan finalizado
    useEffect(() => {
        if (!isModelLoaded || isStreamingHighRes) return;

        if (view360Markers.length > 0) {
            const timer = setTimeout(() => {
                view360Markers.forEach(marker => {
                    if (marker.photo360) {
                        const img = new window.Image();
                        img.src = marker.photo360;
                    }
                });
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [view360Markers, isModelLoaded, isStreamingHighRes, isSafariMobile, isInstagramBrowser]);


    useEffect(() => {
        if (orbitControlsRef.current) {
            const controls = orbitControlsRef.current;

            let userInteractionTimeout;

            const handleStart = () => {
                if (userInteractionTimeout) {
                    clearTimeout(userInteractionTimeout);
                }
                setIsUserControlling(true);
            };

            const handleChange = () => {
                setIsUserControlling(true);

                if (userInteractionTimeout) {
                    clearTimeout(userInteractionTimeout);
                }

                userInteractionTimeout = setTimeout(() => {
                    // No cambiar isUserControlling aquí
                }, 2000);
            };

            controls.addEventListener('start', handleStart);
            controls.addEventListener('change', handleChange);

            return () => {
                controls.removeEventListener('start', handleStart);
                controls.removeEventListener('change', handleChange);
                if (userInteractionTimeout) {
                    clearTimeout(userInteractionTimeout);
                }
            };
        }
    }, []);


    const saveTerrainsToDB = async () => {

        const modelID = currentModelId || idProyect;

        try {
            const response = await axios.post(`/api/controllers/visualizer/${idProyect}`, {
                modelID: modelID,
                terrains: allTerrains,
                view360Markers: view360Markers,
                defaultCamera: defaultCamera,
                background360Rotation: background360Rotation,
                background360RotationX: background360RotationX,
                northOffset: northOffset,
            });
            console.log('Terrenos guardados:', response.data);
            setOriginalTerrains(allTerrains);
            setOriginalView360Markers(view360Markers);
            setOriginalDefaultCamera(defaultCamera);
            setOriginalBackground360Rotation(background360Rotation);
            setOriginalBackground360RotationX(background360RotationX);
            setOriginalNorthOffset(northOffset);

            // Sincronizar todos los modelos cargados localmente con el mismo fondo, rotaciones y norte
            setModels(prev => prev.map(m => ({
                ...m,
                background360: background360,
                background360Rotation: background360Rotation,
                background360RotationX: background360RotationX,
                northOffset: northOffset
            })));
            setcurrentModel(prev => prev ? {
                ...prev,
                background360: background360,
                background360Rotation: background360Rotation,
                background360RotationX: background360RotationX,
                northOffset: northOffset
            } : null);

            setSelectedMarker(null);
            setSelectedTerrain(null);
            setIsEditingMode(false);
            setEditMarkersMode(false);
            return response.data;
        } catch (error) {
            console.error('Error al guardar los terrenos:', error);
            throw error;
        }
    };

    const handleSaveButtonClick = () => {
        toast.promise(
            saveTerrainsToDB(), // Ejecutamos la promesa
            {
                loading: "Guardando cambios en el proyecto...",
                success: (data) => "¡Cambios guardados con éxito!",
                error: (err) => "Error al guardar los cambios."
            }
        );
    };

    const handleExportSchematicPdf = useCallback(async () => {
        const sourceTerrains = (allTerrains && allTerrains.length > 0) ? allTerrains : terrains;
        const hasTerrains = sourceTerrains && sourceTerrains.length > 0;

        // Combinar con las áreas calculadas en tiempo real por AreaVisual si existen
        const terrainsWithAreas = hasTerrains ? sourceTerrains.map(t => ({
            ...t,
            areaCalculated: terrainAreasMap[t.id] ? Number(terrainAreasMap[t.id]) : (t.areaCalculated || 0)
        })) : [];

        setIsGeneratingPdf(true);
        const toastId = toast.loading(hasTerrains ? "Generando vista previa del plano esquemático..." : "Generando vista previa del plano general...");

        // Capturar snapshot de alta calidad del canvas 3D
        let snapshot = null;
        if (captureSnapshotRef.current) {
            try {
                snapshot = captureSnapshotRef.current();
            } catch (e) {
                console.warn("No se pudo capturar snapshot del modelo:", e);
            }
        }

        try {
            const { generateSchematicFloorPlanPdf } = await import('./utils/schematicPdfGenerator');
            const result = await generateSchematicFloorPlanPdf({
                projectInfo,
                terrains: terrainsWithAreas,
                modelName: currentModel?.name || pjname || "Proyecto",
                modelSnapshot: snapshot,
                modelBounds,
                northOffset,
                autoDownload: false
            });

            // Generar URL temporal del PDF para mostrar la vista previa antes de descargar
            const blob = result.doc.output('blob');
            const url = URL.createObjectURL(blob);
            setPdfPreview(prev => {
                if (prev?.url) URL.revokeObjectURL(prev.url);
                return { url, fileName: result.fileName, doc: result.doc, totalLotes: result.totalLotes };
            });

            toast.success(hasTerrains ? `Vista previa lista (${result.totalLotes} lotes)` : "Vista previa del plano lista", { id: toastId });
        } catch (error) {
            console.error("Error al exportar plano esquemático:", error);
            toast.error(error.message || "No se pudo generar el plano esquemático.", { id: toastId });
        } finally {
            setIsGeneratingPdf(false);
        }
    }, [allTerrains, terrains, terrainAreasMap, projectInfo, currentModel, pjname, modelBounds, northOffset]);

    const handleToggleEditingMode = () => {
        if (!isEditingMode) {
            setIsQuickMeasuring(false);
            setDistanceMarkers([]);
            setOriginalTerrains(allTerrains);
            setIsEditingMode(true);
            setEditMarkersMode(false);
            setEditMarkerType('area');
            setAddView360Mode(false);
        } else {
            handleCancelEditing();
        }
    };

    const handleCancelEditing = () => {
        if (window.confirm("¿Deseas descartar los cambios no guardados?")) {
            setTerrains(originalTerrains);
            setAllTerrains(originalTerrains);
            setView360Markers(originalView360Markers);
            setDefaultCamera(originalDefaultCamera);
            setBackground360Rotation(originalBackground360Rotation);
            setBackground360RotationX(originalBackground360RotationX);
            setNorthOffset(originalNorthOffset);
            if (cadastralSnapshot?.geoAnchor) {
                setCadastralGeoAnchor(cadastralSnapshot.geoAnchor);
            }
            setCurrentTerrainMarkers([]);
            setMarkers([]);
            setSelectedMarker(null);
            setSelectedTerrain(null);
            setIsEditingMode(false);
            setEditMarkersMode(false);
        }
    };

    const handleSaveYawOffset = (markerId, yawOffset) => {
        setView360Markers(prev => prev.map(m => (m.id === markerId || m._id === markerId || String(m.id || m._id) === String(markerId)) ? { ...m, yawOffset } : m));
    };

    const handleSetEditMarkerType = (type) => {
        setEditMarkerType(type);
        setAddView360Mode(type === '360');
        setCurrentTerrainMarkers([]);
        setDistanceMarkers([]);
        setMarkers([]);
        setSelectedMarker(null);
        setSelectedTerrain(null);
    };

    const handleAddView360Marker = (position) => {
        setPending360Position(position);
        setNew360Label("Vista 360");
        setNew360File(null);
        setIsAdd360ModalOpen(true);
    };

    const handleSave360Marker = async () => {
        if (!new360File) {
            alert("Por favor selecciona una imagen 360");
            return;
        }

        setIsUploading360(true);
        try {
            const formData = new FormData();
            formData.append("image", new360File);

            const uploadRes = await upload360PhotoAction(idProyect, formData);
            if (uploadRes.success) {
                const newMarker = {
                    id: Date.now(),
                    position: pending360Position,
                    photo360: uploadRes.url,
                    label: new360Label || "Vista 360",
                };

                setView360Markers((prev) => [...prev, newMarker]);
                setIsAdd360ModalOpen(false);
                toast.success("Marcador 360 añadido temporalmente.");
            } else {
                alert("Error al subir la imagen 360: " + uploadRes.message);
            }
        } catch (error) {
            console.error(error);
            alert("Error al guardar el marcador 360");
        } finally {
            setIsUploading360(false);
        }
    };

    const getSelectedMarkerItem = () => {
        if (!selectedMarker) return null;
        const m360 = view360Markers.find(m => m.id === selectedMarker);
        if (m360) return { item: m360, type: '360' };

        const mArea = currentTerrainMarkers.find(m => m.id === selectedMarker);
        if (mArea) return { item: mArea, type: 'area' };

        // Buscar en terrenos guardados
        for (const terrain of terrains) {
            const mTerrain = terrain.markers.find(m => m.id === selectedMarker);
            if (mTerrain) {
                return { item: mTerrain, type: 'terrain-marker', terrainId: terrain.id };
            }
        }

        return null;
    };

    const handleUpdateTerrainName = (newName) => {
        if (!selectedTerrain) return;

        setSelectedTerrain(prev => prev ? { ...prev, name: newName } : null);

        setTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, name: newName } : t
        ));

        setAllTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, name: newName } : t
        ));
    };

    const handleUpdateTerrainStatus = (newStatus) => {
        if (!selectedTerrain) return;

        setSelectedTerrain(prev => prev ? { ...prev, status: newStatus } : null);

        setTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, status: newStatus } : t
        ));

        setAllTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, status: newStatus } : t
        ));
    };

    const handleDeleteMarkerFromTerrain = (markerId) => {
        if (!selectedTerrain) return;

        if (window.confirm("¿Seguro que deseas eliminar este punto del terreno?")) {
            if (selectedMarker === markerId) {
                setSelectedMarker(null);
            }

            const updatedMarkers = selectedTerrain.markers.filter(m => m.id !== markerId);

            if (updatedMarkers.length === 0) {
                setTerrains(prev => prev.filter(t => t.id !== selectedTerrain.id));
                setAllTerrains(prev => prev.filter(t => t.id !== selectedTerrain.id));
                setSelectedTerrain(null);
                toast.success("Terreno eliminado ya que no tiene puntos.");
            } else {
                setSelectedTerrain(prev => prev ? { ...prev, markers: updatedMarkers } : null);

                setTerrains(prev => prev.map(t =>
                    t.id === selectedTerrain.id ? { ...t, markers: updatedMarkers } : t
                ));

                setAllTerrains(prev => prev.map(t =>
                    t.id === selectedTerrain.id ? { ...t, markers: updatedMarkers } : t
                ));
                toast.success("Punto eliminado del terreno.");
            }
        }
    };

    const handleAddMarkerToSelectedTerrain = (position) => {
        if (!selectedTerrain) return;

        const newMarker = {
            id: Date.now(),
            position,
            label: `Punto ${selectedTerrain.markers.length + 1}`,
        };

        const updatedMarkers = [...selectedTerrain.markers, newMarker];

        setSelectedTerrain(prev => prev ? { ...prev, markers: updatedMarkers } : null);

        setTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, markers: updatedMarkers } : t
        ));

        setAllTerrains(prev => prev.map(t =>
            t.id === selectedTerrain.id ? { ...t, markers: updatedMarkers } : t
        ));

        toast.success("Punto añadido al terreno.");
    };

    const handleSetDefaultCamera = () => {
        if (!orbitControlsRef.current) return;
        const controls = orbitControlsRef.current;
        const camera = controls.object;

        const position = [camera.position.x, camera.position.y, camera.position.z];
        const target = [controls.target.x, controls.target.y, controls.target.z];

        setDefaultCamera({ position, target });
        toast.success("Posición de cámara capturada localmente. Haz clic en 'Guardar Cambios' para persistir.");
    };

    const handleSetCurrentAsNorth = () => {
        if (!orbitControlsRef.current) return;
        const camera = orbitControlsRef.current.object;
        const azimuth = Math.round(getCameraWorldAzimuthDeg(camera));
        setNorthOffset(azimuth);
        toast.success(`Norte calibrado a ${azimuth}°. Haz clic en 'Guardar Cambios' para persistir.`);
    };

    const selectedInfo = getSelectedMarkerItem();

    const handleUpdateMarkerPosition = (axis, value) => {
        if (!selectedMarker || !selectedInfo) return;

        if (axis === 'all') {
            const newPos = value;
            if (selectedInfo.type === '360') {
                setView360Markers(prev => prev.map(m => m.id === selectedMarker ? { ...m, position: newPos } : m));
            } else if (selectedInfo.type === 'area') {
                setCurrentTerrainMarkers(prev => prev.map(m => m.id === selectedMarker ? { ...m, position: newPos } : m));
                setMarkers(prev => prev.map(m => m.id === selectedMarker ? { ...m, position: newPos } : m));
            } else if (selectedInfo.type === 'terrain-marker') {
                setTerrains(prev => prev.map(t => {
                    if (t.id === selectedInfo.terrainId) {
                        return {
                            ...t,
                            markers: t.markers.map(m => m.id === selectedMarker ? { ...m, position: newPos } : m)
                        };
                    }
                    return t;
                }));
                setAllTerrains(prev => prev.map(t => {
                    if (t.id === selectedInfo.terrainId) {
                        return {
                            ...t,
                            markers: t.markers.map(m => m.id === selectedMarker ? { ...m, position: newPos } : m)
                        };
                    }
                    return t;
                }));
            }
            return;
        }

        const numericValue = parseFloat(value);
        if (isNaN(numericValue)) return;

        if (selectedInfo.type === '360') {
            setView360Markers(prev => prev.map(m => {
                if (m.id === selectedMarker) {
                    const newPos = [...m.position];
                    if (axis === 'x') newPos[0] = numericValue;
                    if (axis === 'y') newPos[1] = numericValue;
                    if (axis === 'z') newPos[2] = numericValue;
                    return { ...m, position: newPos };
                }
                return m;
            }));
        } else if (selectedInfo.type === 'area') {
            setCurrentTerrainMarkers(prev => prev.map(m => {
                if (m.id === selectedMarker) {
                    const newPos = [...m.position];
                    if (axis === 'x') newPos[0] = numericValue;
                    if (axis === 'y') newPos[1] = numericValue;
                    if (axis === 'z') newPos[2] = numericValue;
                    return { ...m, position: newPos };
                }
                return m;
            }));
            setMarkers(prev => prev.map(m => {
                if (m.id === selectedMarker) {
                    const newPos = [...m.position];
                    if (axis === 'x') newPos[0] = numericValue;
                    if (axis === 'y') newPos[1] = numericValue;
                    if (axis === 'z') newPos[2] = numericValue;
                    return { ...m, position: newPos };
                }
                return m;
            }));
        } else if (selectedInfo.type === 'terrain-marker') {
            setTerrains(prev => prev.map(t => {
                if (t.id === selectedInfo.terrainId) {
                    return {
                        ...t,
                        markers: t.markers.map(m => {
                            if (m.id === selectedMarker) {
                                const newPos = [...m.position];
                                if (axis === 'x') newPos[0] = numericValue;
                                if (axis === 'y') newPos[1] = numericValue;
                                if (axis === 'z') newPos[2] = numericValue;
                                return { ...m, position: newPos };
                            }
                            return m;
                        })
                    };
                }
                return t;
            }));
            setAllTerrains(prev => prev.map(t => {
                if (t.id === selectedInfo.terrainId) {
                    return {
                        ...t,
                        markers: t.markers.map(m => {
                            if (m.id === selectedMarker) {
                                const newPos = [...m.position];
                                if (axis === 'x') newPos[0] = numericValue;
                                if (axis === 'y') newPos[1] = numericValue;
                                if (axis === 'z') newPos[2] = numericValue;
                                return { ...m, position: newPos };
                            }
                            return m;
                        })
                    };
                }
                return t;
            }));
        }
    };

    const handleUpdateMarkerLabel = (label) => {
        if (!selectedMarker || !selectedInfo) return;
        if (selectedInfo.type === '360') {
            setView360Markers(prev => prev.map(m => m.id === selectedMarker ? { ...m, label } : m));
        } else if (selectedInfo.type === 'area') {
            setCurrentTerrainMarkers(prev => prev.map(m => m.id === selectedMarker ? { ...m, label } : m));
            setMarkers(prev => prev.map(m => m.id === selectedMarker ? { ...m, label } : m));
        } else if (selectedInfo.type === 'terrain-marker') {
            setTerrains(prev => prev.map(t => {
                if (t.id === selectedInfo.terrainId) {
                    return {
                        ...t,
                        markers: t.markers.map(m => m.id === selectedMarker ? { ...m, label } : m)
                    };
                }
                return t;
            }));
            setAllTerrains(prev => prev.map(t => {
                if (t.id === selectedInfo.terrainId) {
                    return {
                        ...t,
                        markers: t.markers.map(m => m.id === selectedMarker ? { ...m, label } : m)
                    };
                }
                return t;
            }));
        }
    };

    const handleDeleteSelectedMarker = () => {
        if (!selectedMarker || !selectedInfo) return;
        if (window.confirm("¿Seguro que deseas eliminar este marcador?")) {
            if (selectedInfo.type === '360') {
                setView360Markers(prev => prev.filter(m => m.id !== selectedMarker));
            } else if (selectedInfo.type === 'area') {
                setCurrentTerrainMarkers(prev => prev.filter(m => m.id !== selectedMarker));
                setMarkers(prev => prev.filter(m => m.id !== selectedMarker));
            } else if (selectedInfo.type === 'terrain-marker') {
                setTerrains(prev => prev.map(t => {
                    if (t.id === selectedInfo.terrainId) {
                        return {
                            ...t,
                            markers: t.markers.filter(m => m.id !== selectedMarker)
                        };
                    }
                    return t;
                }).filter(t => t.markers.length > 0));
                setAllTerrains(prev => prev.map(t => {
                    if (t.id === selectedInfo.terrainId) {
                        return {
                            ...t,
                            markers: t.markers.filter(m => m.id !== selectedMarker)
                        };
                    }
                    return t;
                }).filter(t => t.markers.length > 0));
            }
            setSelectedMarker(null);
            toast.success("Marcador eliminado.");
        }
    };

    const handleNudgeMarkerPosition = (axis, direction) => {
        if (!selectedMarker || !selectedInfo) return;
        const currentVal = selectedInfo.item.position[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
        const step = 0.5;
        const newVal = currentVal + (direction === 'up' ? step : -step);
        handleUpdateMarkerPosition(axis, newVal);
    };

    useEffect(() => {
        if (!isEditingMode) return;

        const handleKeyDown = (e) => {
            const key = e.key.toLowerCase();
            if (key === 'c' || key === 'v') {
                const active = document.activeElement;
                if (active && (
                    active.tagName === 'INPUT' ||
                    active.tagName === 'TEXTAREA' ||
                    active.isContentEditable
                )) {
                    return;
                }
                if (key === 'c') {
                    setEditMarkersMode(true);
                } else if (key === 'v') {
                    setEditMarkersMode(false);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isEditingMode]);

    const handleUpdateModelNotes = (modelId, newNotes, updatedBy, updatedAt) => {
        setModels(prev => prev.map(m => (m._id === modelId || m.key === modelId) ? { ...m, version_notes: newNotes, updated_by: updatedBy, notes_updated_at: updatedAt } : m));
        setcurrentModel(prev => (prev?._id === modelId || prev?.key === modelId) ? { ...prev, version_notes: newNotes, updated_by: updatedBy, notes_updated_at: updatedAt } : prev);
    };

    useEffect(() => {
        if (gltf && gltf.scene) {
            gltf.scene.traverse((node) => {
                if (node.isMesh) {
                    // Si activamos el modo elevación
                    if (isElevationMode) {
                        // Guardar el material original si no existe
                        if (!node.userData.originalMaterial) {
                            node.userData.originalMaterial = node.material;
                        }

                        // Crear material de elevación para este mesh
                        node.material = new THREE.ShaderMaterial({
                            uniforms: {
                                minHeight: { value: heightBounds.min },
                                maxHeight: { value: heightBounds.max },
                            },
                            vertexShader: `
                                varying float vHeight;
                                void main() {
                                    vHeight = (modelMatrix * vec4(position, 1.0)).y;
                                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                                }
                            `,
                            fragmentShader: `
                                uniform float minHeight;
                                uniform float maxHeight;
                                varying float vHeight;
                                void main() {
                                    float h = (vHeight - minHeight) / (maxHeight - minHeight);
                                    h = clamp(h, 0.0, 1.0);
                                    
                                    vec3 color;
                                    if (h < 0.25) {
                                        color = mix(vec3(0.0, 0.0, 0.5), vec3(0.0, 0.5, 1.0), h * 4.0);
                                    } else if (h < 0.5) {
                                        color = mix(vec3(0.0, 0.5, 1.0), vec3(0.0, 1.0, 0.0), (h - 0.25) * 4.0);
                                    } else if (h < 0.75) {
                                        color = mix(vec3(0.0, 1.0, 0.0), vec3(1.0, 1.0, 0.0), (h - 0.5) * 4.0);
                                    } else {
                                        color = mix(vec3(1.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0), (h - 0.75) * 4.0);
                                    }
                                    
                                    gl_FragColor = vec4(color, 1.0);
                                }
                            `,
                            wireframe: isWireframe
                        });
                    } else {
                        // Restaurar material original si existe
                        if (node.userData.originalMaterial) {
                            node.material = node.userData.originalMaterial;
                        }
                    }

                    // Siempre aplicar el estado de wireframe al material actual
                    if (Array.isArray(node.material)) {
                        node.material.forEach(m => {
                            if (m) m.wireframe = isWireframe;
                        });
                    } else if (node.material) {
                        node.material.wireframe = isWireframe;
                    }
                }
            });
        }
    }, [isElevationMode, isWireframe, gltf, heightBounds]);

    // Prevenir zoom nativo y desalineacion del viewport en moviles
    useEffect(() => {
        const preventGestureZoom = (e) => {
            e.preventDefault();
        };
        document.addEventListener('gesturestart', preventGestureZoom, { passive: false });
        document.addEventListener('gesturechange', preventGestureZoom, { passive: false });
        return () => {
            document.removeEventListener('gesturestart', preventGestureZoom);
            document.removeEventListener('gesturechange', preventGestureZoom);
        };
    }, []);

    const getSelectedMarkerPosition = () => {
        const info = getSelectedMarkerItem();
        if (info && info.item) {
            return info.item.position;
        }
        return [0, 0, 0];
    };

    const hasChanges = JSON.stringify(allTerrains) !== JSON.stringify(originalTerrains) ||
        JSON.stringify(view360Markers) !== JSON.stringify(originalView360Markers) ||
        JSON.stringify(defaultCamera) !== JSON.stringify(originalDefaultCamera) ||
        background360Rotation !== originalBackground360Rotation ||
        background360RotationX !== originalBackground360RotationX ||
        northOffset !== originalNorthOffset;

    const selectedMarkerPosition = getSelectedMarkerPosition();








    return (
        <div className="flex flex-col items-center h-[100dvh] max-h-[100dvh] w-full overflow-hidden fixed inset-0 select-none touch-none overscroll-none">
            <Toaster richColors closeButton position="bottom-right" duration={10000} containerStyle={{ zIndex: 999999 }} />

            {/* div de carga inicial */}

            {(isLoadingScreenVisible) && (
                <div className='bg-white text-black w-full h-full absolute z-[100000000] flex flex-col justify-center items-center gap-[20px]'>
                    <div className='md:w-[90% sm:w-[98%] w-[98%]'>
                        <SliderLoading info={projectInfo} />
                    </div>
                    <div>
                        < BlocksShuffle3 className="text-6xl text-black" />
                    </div>
                    <div className='w-full max-w-xs px-4 flex flex-col items-center gap-2 text-center text-black'>
                        <p className="text-sm font-medium">Cargando modelo, esto puede tomar un tiempo la primera vez.</p>
                        {loadingProgress > 0 && (
                            <div className="w-full flex flex-col items-center gap-1 mt-1">
                                <div className="w-full h-2 bg-black/10 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[#0CDBFF] transition-all duration-150 rounded-full"
                                        style={{ width: `${loadingProgress}%` }}
                                    />
                                </div>
                                <span className="text-xs font-mono text-black/70">
                                    {loadingProgress}% {loadingBytesInfo ? `(${loadingBytesInfo.loadedMB} / ${loadingBytesInfo.totalMB} MB)` : ''}
                                </span>
                            </div>
                        )}
                    </div>
                    <div className="fixed bottom-[calc(1vh+14px)] right-[calc(2vw+10px)] z-[9999] md:bottom-4 md:right-4 flex flex-col items-end gap-3">
                        <Link
                            href={`/web/views/visualizer/easyview?id=${encodeURIComponent(searchParams.get("id") || "")}&modelIndex=${currentIndexModel}`}
                            className="flex items-center justify-center gap-2 px-4 h-10 bg-black/60 backdrop-blur-md border border-white/20 rounded-full shadow-lg hover:bg-white/20 transition-all text-white"
                            title="¿Problemas de rendimiento en el móvil? Visualizar con EasyView"
                        >
                            <span className="text-sm font-semibold">Visualizar con EasyView</span>
                            <Eye className="w-5 h-5 text-white" />
                        </Link>
                        <a
                            href="https://wa.me/+573019027822" // Reemplaza con tu número de WhatsApp
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center w-12 h-12 bg-green-500 rounded-full shadow-lg hover:bg-green-600 transition-colors"
                        >
                            <Whatsapp className="text-white text-1xl" />

                        </a>
                    </div>
                </div>
            )}

            {/* Canvas Header Controls */}
            <div className="flex justify-between w-full pt-[12px] px-[10px] sm:px-[15px] bg-transparent z-[10] absolute items-center gap-1.5 sm:gap-4 pointer-events-none">
                <div className="pointer-events-auto shrink-0">
                    {(!isPublish || isStandalonePwa()) ?
                        <Link
                            href={!isOnline ? '/offline' : '/web/views/user/feed'}
                            onClick={(e) => {
                                if (!isOnline) {
                                    e.preventDefault();
                                    window.location.href = '/offline';
                                }
                            }}
                        >
                            <button 
                                type="button" 
                                className="flex items-center justify-center h-10 px-3 sm:px-4 text-sm font-medium text-white bg-black/60 backdrop-blur-md border border-white/20 rounded-full shadow-lg hover:bg-black/80 transition-all gap-1.5 shrink-0"
                                title="Regresar al feed"
                            >
                                <BackArrowIcon className="w-4 h-4 text-white shrink-0" />
                                <span className="hidden sm:inline">Regresar</span>
                            </button>
                        </Link> :

                        <div className="shrink-0">
                            <Image
                                src='/logos/isotipo-full-color.png'
                                alt="My View Icon"
                                width={40}
                                height={40}
                                className="rounded-full shrink-0"
                            />
                        </div>
                    }
                </div>
                <div className="pointer-events-auto min-w-0">
                    {isModelLoaded &&
                        <Toolbar
                            onToggleLight={changeLight}
                            onMeasureDistance={handleToggleQuickMeasure}
                            isMeasuringDistance={isQuickMeasuring}
                            onMeasureArea={() => console.log('')}
                            onSelectMode={() => console.log('')}
                            onReset={handleResetMarkers}
                            lightMode={light}
                            showTerrains={toggleTerrains}
                            areTerrainsVisible={showTerrains}
                            isWireframe={isWireframe}
                            onToggleWireframe={() => setIsWireframe(!isWireframe)}
                            isElevationMode={isElevationMode}
                            onToggleElevation={() => setIsElevationMode(!isElevationMode)}
                            currentView={currentView}
                            onChangeView={(view) => {
                                if (view !== 'plant' && isBlueprintMode) {
                                    setIsBlueprintMode(false);
                                }
                                if (view === 'free') {
                                    setIsAutoRotate(false);
                                    if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
                                        document.activeElement.blur();
                                    }
                                    setTimeout(() => {
                                        try {
                                            const canvas = document.querySelector('canvas');
                                            if (canvas && document.pointerLockElement !== canvas) {
                                                canvas.requestPointerLock?.();
                                            }
                                        } catch (_) {}
                                    }, 50);
                                }
                                setCurrentView(view);
                            }}
                            canEdit={!isPublish}
                            isEditingMode={isEditingMode}
                            onToggleEditingMode={handleToggleEditingMode}
                            isAutoRotate={isAutoRotate}
                            onToggleAutoRotate={() => setIsAutoRotate(!isAutoRotate)}
                            showBackground360={showBackground360}
                            onToggleBackground360={() => setShowBackground360(!showBackground360)}
                            hasBackground360={!!background360}
                            showContours={showContours}
                            onToggleContours={handleToggleContours}
                            showCadastral={showCadastral}
                            onToggleCadastral={handleToggleCadastral}
                            hasCadastral={Boolean(cadastralSnapshot)}
                            isBlueprintMode={isBlueprintMode}
                            onToggleBlueprintMode={handleToggleBlueprintMode}
                        />}
                </div>
                <div className="pointer-events-auto shrink-0">
                    <InformationCard
                        info={projectInfo}
                        currentModel={currentModel}
                        session={session}
                        onUpdateModelNotes={handleUpdateModelNotes}
                        onExportSchematicPdf={isModelLoaded ? handleExportSchematicPdf : undefined}
                        isGeneratingPdf={isGeneratingPdf}
                    />
                </div>
            </div>

            {/* Brújula Horizontal HUD debajo del Toolbar */}
            {isModelLoaded && (
                <div className="absolute left-1/2 -translate-x-1/2 z-[10] pointer-events-auto top-[68px] sm:top-[74px]">
                    <Compass ref={compassRef} onResetNorth={handleResetNorth} />
                </div>
            )}

            {/* HUD compacto de medición de distancia (debajo de la brújula en móvil, abajo en escritorio) */}
            {isModelLoaded && !isEditingMode && (isQuickMeasuring || distanceMarkers.length > 0) && (
                <div className="fixed top-[116px] sm:top-auto sm:bottom-14 left-1/2 -translate-x-1/2 z-[40] pointer-events-auto max-w-[calc(100vw-24px)]">
                    <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-black/80 backdrop-blur-md border border-[#0CDBFF]/40 shadow-[0_8px_30px_rgba(0,0,0,0.65)] text-xs text-white whitespace-nowrap">
                        <span className="w-2 h-2 rounded-full bg-[#0CDBFF] shrink-0" />
                        {isQuickMeasuring && distanceMarkers.length === 0 && (
                            <span>Haz clic en el punto inicial (A)</span>
                        )}
                        {isQuickMeasuring && distanceMarkers.length === 1 && (
                            <span>Haz clic en el punto final (B)</span>
                        )}
                        {distanceMarkers.length >= 2 && quickMeasuredDistance !== null && (
                            <span className="flex items-center gap-2">
                                <span className="text-white/75">Distancia:</span>
                                <strong className="text-[#0CDBFF] text-sm font-bold">
                                    {quickMeasuredDistance.toFixed(2)} m
                                </strong>
                            </span>
                        )}
                        {distanceMarkers.length >= 2 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setDistanceMarkers([]);
                                    setIsAutoRotate(false);
                                    setIsQuickMeasuring(true);
                                }}
                                className="px-2.5 py-0.5 rounded-full bg-[#0CDBFF]/15 hover:bg-[#0CDBFF]/25 border border-[#0CDBFF]/35 text-[11px] text-[#0CDBFF] font-medium transition-colors"
                            >
                                Nueva
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setIsQuickMeasuring(false);
                                setDistanceMarkers([]);
                            }}
                            aria-label="Cerrar medición"
                            className="w-5 h-5 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}

            {/* Panel HUD de Plano, Curvas de Nivel y Capas Catastrales */}
            {isModelLoaded && (
                <PlanLayersPanel
                    isOpen={isLayersPanelOpen}
                    onClose={() => setIsLayersPanelOpen(false)}
                    showContours={showContours}
                    onToggleContours={handleToggleContours}
                    contourInterval={contourInterval}
                    onChangeContourInterval={setContourInterval}
                    isBlueprintMode={isBlueprintMode}
                    onToggleBlueprintMode={handleToggleBlueprintMode}
                    hasCadastral={Boolean(cadastralSnapshot)}
                    showCadastral={showCadastral}
                    onToggleCadastral={handleToggleCadastral}
                    cadastralSnapshot={cadastralSnapshot}
                    cadastralGeoAnchor={cadastralGeoAnchor}
                    cadastralVisibility={cadastralVisibility}
                    onToggleCadastralLayer={handleToggleCadastralLayer}
                    selectedParcel={selectedParcel}
                    onCloseSelectedParcel={() => setSelectedParcel(null)}
                />
            )}

            {/* Vista previa del Plano Esquemático (PDF) antes de descargar */}
            <Modal
                isOpen={!!pdfPreview}
                onClose={handleClosePdfPreview}
                size="5xl"
                scrollBehavior="inside"
                backdrop="blur"
                classNames={{
                    base: "bg-[#061626] border border-white/15 text-white max-h-[92vh]",
                    header: "border-b border-white/10",
                    footer: "border-t border-white/10",
                    closeButton: "text-white/70 hover:bg-white/10"
                }}
            >
                <ModalContent>
                    <ModalHeader className="flex flex-col gap-0.5">
                        <span className="text-base font-bold">Vista previa del plano</span>
                        <span className="text-xs font-normal text-white/50">
                            {pdfPreview?.totalLotes ? `${pdfPreview.totalLotes} lotes` : 'Planta general del proyecto'} · {pdfPreview?.fileName}
                        </span>
                    </ModalHeader>
                    <ModalBody className="p-0">
                        {pdfPreview?.url && (
                            <iframe
                                src={`${pdfPreview.url}#toolbar=0&navpanes=0&view=FitH`}
                                title="Vista previa del plano esquemático"
                                className="w-full h-[70vh] bg-white"
                            />
                        )}
                    </ModalBody>
                    <ModalFooter className="flex items-center justify-between gap-2">
                        <span className="hidden sm:inline text-[11px] text-white/40">
                            ¿No ves la vista previa en tu dispositivo? Descárgalo directamente.
                        </span>
                        <div className="flex gap-2 ml-auto">
                            <Button variant="flat" className="bg-white/10 text-white" onPress={handleClosePdfPreview}>
                                Cerrar
                            </Button>
                            <Button className="bg-cyan-500 text-black font-bold" onPress={handleDownloadPdfPreview}>
                                Descargar PDF
                            </Button>
                        </div>
                    </ModalFooter>
                </ModalContent>
            </Modal>





            {/* Se condiciona el renderizado general no safari (monta Canvas en paralelo para precargar shaders y entorno) */}

            {(isModelLoaded || currentModel) && (
                <div className='flex w-full h-full flex-col sm:flex-row'>
                    <div className='flex w-full h-full relative'>
                        {currentView === 'free' && (
                            <>
                                <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-30 bg-black/60 backdrop-blur-md border border-white/15 text-white/90 px-3.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-2.5 shadow-2xl pointer-events-auto select-none">
                                    <span className="w-2 h-2 rounded-full bg-[#0CDBFF] shadow-[0_0_6px_rgba(12,219,255,0.8)] animate-pulse shrink-0" />
                                    <span className="text-white/80 text-[11px] sm:text-xs">
                                        <strong className="text-white font-semibold">WASD</strong> Moverse <span className="text-white/30">·</span> <strong className="text-white font-semibold">Espacio</strong> Subir <span className="text-white/30">·</span> <strong className="text-white font-semibold">E</strong> Bajar
                                    </span>
                                    <button 
                                        onClick={handleExitFreeView}
                                        className="ml-1 bg-white/10 hover:bg-white/20 text-white px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all border border-white/15 hover:border-white/30"
                                    >
                                        Salir (ESC)
                                    </button>
                                </div>

                                {/* Puntero central sutil y discreto */}
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex items-center justify-center w-5 h-5">
                                    <div className="absolute w-3.5 h-[1.5px] bg-[#0CDBFF]/80 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                                    <div className="absolute h-3.5 w-[1.5px] bg-[#0CDBFF]/80 rounded-full shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                                    <div className="absolute w-1 h-1 rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,0.8)]" />
                                </div>
                            </>
                        )}
                        <Suspense fallback={<LoadingScreen info={projectInfo} />}>
                            <Canvas
                                id="visualizer-canvas"
                                frameloop={isPhoto360ModalOpen ? "never" : "always"}
                                style={{ cursor: currentView === 'free' ? 'none' : (editMarkersMode ? 'crosshair' : 'default'), touchAction: 'none' }}
                                dpr={[1, 2]}
                                ref={objectRef}
                                camera={{ position: currentModel?.defaultCamera?.position || [0, 160, 0], fov: 75 }}
                                performance={{ min: 0.5 }}
                                gl={{
                                    antialias: true,
                                    powerPreference: "high-performance",
                                    precision: "highp",
                                    alpha: false,
                                    preserveDrawingBuffer: true,
                                }}
                                onCreated={({ gl }) => {
                                    gl.toneMapping = THREE.LinearToneMapping
                                    gl.physicallyCorrectLights = true
                                    gl.toneMappingExposure = 1.25
                                    getGltfLoader(gl)
                                }}
                            >
                                <AdaptiveDpr />
                                <ambientLight intensity={1} />
                                <directionalLight color="white" position={[0, 2, 50]} />

                                <CameraViewManager cameraView={cameraView} />
                                <ViewManager viewType={currentView} orbitControlsRef={orbitControlsRef} />
                                <FirstPersonNavigation enabled={currentView === 'free'} onExit={handleExitFreeView} />
                                <CompassSync compassRef={compassRef} northOffset={northOffset} />
                                <MinimapSync radarRef={minimapRadarRef} bounds={minimapBounds} />
                                <CaptureHelper onReady={(fn) => { captureSnapshotRef.current = fn; }} />
                                {/* <CameraDebugger /> */}

                                {(editMarkersMode || isQuickMeasuring) && (
                                    <ClickHandler
                                        onAddMarker={
                                            isQuickMeasuring || editMarkerType === 'distance'
                                                ? handleAddDistanceMarker
                                                : (selectedTerrain ? handleAddMarkerToSelectedTerrain : handleAddMarker)
                                        }
                                        objectRef={objectRef}
                                        onAddView360Marker={handleAddView360Marker}
                                        addView360Mode={!isQuickMeasuring && addView360Mode}
                                    />
                                )}
                                {/* {markers.map(marker => (
                                <Marker
                                    key={marker.id}
                                    position={marker.position}
                                    label={marker.label}
                                ))} */}

                                {isModelLoaded && currentTerrainMarkers.map(marker => {
                                    const isSelected = isEditingMode && selectedMarker === marker.id;
                                    if (isSelected) {
                                        return (
                                            <mesh
                                                key={marker.id}
                                                ref={setSelectedMarkerObj}
                                                position={marker.position}
                                            >
                                                <sphereGeometry args={[0.8, 32, 32]} />
                                                <meshStandardMaterial color="yellow" emissive="yellow" emissiveIntensity={0.3} />
                                            </mesh>
                                        );
                                    }
                                    return (
                                        <Marker
                                            key={marker.id}
                                            position={marker.position}
                                            label={marker.label}
                                            onClick={() => setSelectedMarker(marker.id)}
                                        />
                                    );
                                })}
                                {showTerrains && view360Markers.map(marker => {
                                    const isSelected = isEditingMode && selectedMarker === marker.id;
                                    if (isSelected) {
                                        return (
                                            <group
                                                key={marker.id}
                                                ref={setSelectedMarkerObj}
                                                position={marker.position}
                                            >
                                                <mesh>
                                                    <sphereGeometry args={[0.8, 32, 32]} />
                                                    <meshStandardMaterial color="orange" emissive="orange" emissiveIntensity={0.5} />
                                                </mesh>
                                                <Marker360
                                                    position={[0, -6, 0]}
                                                    label={marker.label}
                                                    color="orange"
                                                    hidden={isPhoto360ModalOpen}
                                                    picture={marker.lowpic}
                                                    onClick={() => {
                                                        setSelectedMarker(marker.id);
                                                        setPhoto360Url(marker.photo360);
                                                        setIsPhoto360ModalOpen(true);
                                                    }}
                                                />
                                            </group>
                                        );
                                    }
                                    return (
                                        <Marker360
                                            key={marker.id}
                                            position={marker.position}
                                            label={marker.label}
                                            color="orange"
                                            hidden={isPhoto360ModalOpen}
                                            picture={marker.lowpic}
                                            onClick={() => {
                                                if (isEditingMode) {
                                                    setSelectedMarker(marker.id);
                                                } else {
                                                    setPhoto360Url(marker.photo360);
                                                    setIsPhoto360ModalOpen(true);
                                                }
                                            }}
                                        />
                                    );
                                })}
                                {isModelLoaded && showTerrains && terrains.map((terrain) => (
                                    <React.Fragment key={terrain.id}>
                                        {terrain.markers.map(marker => {
                                            const isSelected = isEditingMode && selectedMarker === marker.id;
                                            if (isSelected) {
                                                return (
                                                    <mesh
                                                        key={marker.id}
                                                        ref={setSelectedMarkerObj}
                                                        position={marker.position}
                                                    >
                                                        <sphereGeometry args={[0.8, 32, 32]} />
                                                        <meshStandardMaterial color="yellow" emissive="yellow" emissiveIntensity={0.3} />
                                                    </mesh>
                                                );
                                            }
                                            return (
                                                <Marker
                                                    key={marker.id}
                                                    position={marker.position}
                                                    label={marker.label}
                                                    onClick={() => {
                                                        setSelectedMarker(marker.id);
                                                        setSelectedTerrain(terrain);
                                                    }}
                                                />
                                            );
                                        })}
                                        {terrain.markers.length > 2 && (
                                            <AreaVisual
                                                pjname={terrain.name || "Área"}
                                                status={terrain.status || "disponible"}
                                                terrains={terrains}
                                                markers={terrain.markers}
                                                areaCalculated={(val) => handleTerrainAreaCalculated(terrain.id, val)}
                                                onClick={() => {
                                                    if (isEditingMode) {
                                                        setSelectedTerrain(terrain);
                                                        setSelectedMarker(null);
                                                    } else {
                                                        setActiveTerrainForDetail(terrain);
                                                    }
                                                }}
                                            />
                                        )}
                                    </React.Fragment>
                                ))}

                                {(editMarkerType === 'distance' || isQuickMeasuring || (!isEditingMode && distanceMarkers.length > 0)) && (
                                    <DistanceVisual
                                        markers={distanceMarkers}
                                    />
                                )}

                                {isEditingMode && selectedMarker && selectedMarkerObj && (
                                    <TransformControls
                                        key={selectedMarker}
                                        ref={transformControlsRef}
                                        object={selectedMarkerObj}
                                        mode="translate"
                                        onMouseDown={() => {
                                            if (orbitControlsRef.current) orbitControlsRef.current.enabled = false;
                                        }}
                                        onMouseUp={() => {
                                            if (orbitControlsRef.current) orbitControlsRef.current.enabled = true;
                                            const target = transformControlsRef.current?.object;
                                            if (target) {
                                                const newPos = [target.position.x, target.position.y, target.position.z];
                                                handleUpdateMarkerPosition('all', newPos);
                                            }
                                        }}
                                    />
                                )}

                                {gltf && <ModelComponent gltf={gltf} ref={objectRef} />}
                                {isModelLoaded && gltf?.scene && showContours && (
                                    <ContourOverlay3D
                                        gltfScene={gltf.scene}
                                        showContours={showContours}
                                        contourInterval={contourInterval}
                                        baseElevation={cadastralGeoAnchor?.baseElevation || 0}
                                        dimTerrain={0}
                                    />
                                )}
                                {isModelLoaded && gltf?.scene && showCadastral && cadastralSnapshot && (
                                    <CadastralLayer3D
                                        snapshot={cadastralSnapshot}
                                        gltfScene={gltf.scene}
                                        modelBounds={modelBounds}
                                        geoAnchor={cadastralGeoAnchor}
                                        northOffset={northOffset}
                                        visibility={cadastralVisibility}
                                        selectedParcelId={selectedParcel?.id || null}
                                        onSelectParcel={setSelectedParcel}
                                        disableInteraction={editMarkersMode}
                                    />
                                )}
                                {/* <CameraPositioner /> */}
                                {/* <CameraController terrain={selectedTerrain} /> */}
                                {currentView !== 'free' && (
                                    <OrbitControls
                                        makeDefault
                                        ref={(controls) => {
                                            if (controls) {
                                                orbitControlsRef.current = controls;
                                                if (lastOrbitTargetRef.current) {
                                                    controls.target.copy(lastOrbitTargetRef.current);
                                                    controls.update();
                                                }
                                            }
                                        }}
                                        minDistance={0.2}
                                        minPolarAngle={0.05}
                                        maxPolarAngle={Math.PI / 2}
                                        enableDamping={true}
                                        dampingFactor={0.05}
                                        autoRotate={isAutoRotate}
                                        autoRotateSpeed={1.5}
                                        onStart={() => setIsAutoRotate(false)}
                                    />
                                )}
                                {background360 && showBackground360 && isOnline ? (
                                    <ErrorBoundary fallback={
                                        <>
                                            <color attach="background" args={["#020b12"]} />
                                            <FadedGrid y={modelBounds?.minY != null ? modelBounds.minY - 0.5 : -0.05} />
                                        </>
                                    }>
                                        <Suspense fallback={null}>
                                            <Background360 url={background360} rotation={background360Rotation} rotationX={background360RotationX} />
                                            <ErrorBoundary fallback={null}>
                                                <Environment preset={light} />
                                            </ErrorBoundary>
                                        </Suspense>
                                    </ErrorBoundary>
                                ) : (
                                    <>
                                        <color attach="background" args={["#020b12"]} />
                                        <FadedGrid y={modelBounds?.minY != null ? modelBounds.minY - 0.5 : -0.05} />
                                        {isOnline && (
                                            <ErrorBoundary fallback={null}>
                                                <Suspense fallback={null}>
                                                    <Environment preset={light} />
                                                </Suspense>
                                            </ErrorBoundary>
                                        )}
                                    </>
                                )}

                                {/* </Suspense> */}
                            </Canvas>
                        </Suspense>


                        <div className="z-[9999]">
                            {isStreamingHighRes && !isSwitchingModel && (
                                <div className="fixed bottom-4 right-20 flex items-center gap-2.5 bg-black/65 backdrop-blur-md border border-[#0CDBFF]/30 px-3.5 py-1.5 rounded-full shadow-lg z-[10000] pointer-events-none">
                                    <span className="w-2 h-2 rounded-full bg-[#0CDBFF] animate-ping" />
                                    <span className="text-white/90 text-xs font-medium tracking-wide">
                                        Refinando modelo HD{streamingProgress > 0 ? ` · ${streamingProgress}%` : '...'}
                                    </span>
                                </div>
                            )}
                            {isSwitchingModel && (
                                <div className="fixed bottom-40 left-1/2 transform -translate-x-1/2 flex items-center gap-3 bg-black/60 backdrop-blur-md border border-white/20 px-6 py-2 rounded-full shadow-lg z-[10000]">
                                    <Spinner color="white" size="sm" />
                                    <span className="text-white text-sm font-medium tracking-wide">Cargando modelo...</span>
                                </div>
                            )}
                            {isModelLoaded && (
                                <div className={`fixed bottom-[calc(1vh+5px)] left-[calc(2vw+6px)] z-[9999] md:bottom-4 md:left-4 flex flex-col items-start gap-1 transition-all duration-300 ${
                                    activeTerrainForDetail ? 'opacity-0 pointer-events-none sm:opacity-100 sm:pointer-events-auto' : 'opacity-100 pointer-events-auto'
                                }`}>
                                    <Minimap
                                        terrains={allTerrains.length > 0 ? allTerrains : terrains}
                                        bounds={minimapBounds}
                                        radarRef={minimapRadarRef}
                                        onTeleport={handleMinimapTeleport}
                                        onResetView={handleResetNorth}
                                        northOffset={northOffset}
                                        isModelLoaded={isModelLoaded}
                                        projectName={pjname || projectInfo?.name}
                                    />
                                    <div className="navigation-controls flex flex-col items-center mb-4 gap-2">
                                        <div className="flex flex-col items-center mb-1">
                                            <span className="text-[12px] uppercase tracking-wider text-white font-bold mb-0.5 drop-shadow-md">
                                                {projectInfo?.name || pjname || "Proyecto"}
                                            </span>
                                            <span className="text-[9px] uppercase tracking-tighter text-white/40 font-medium mb-1">
                                                Fecha de toma
                                            </span>

                                            <Dropdown className="bg-[#1a1a1a]/90 backdrop-blur-md border border-white/10" placement="top">
                                                <DropdownTrigger>
                                                    <Button
                                                        variant="light"
                                                        className="text-center text-xs md:text-sm font-medium text-white bg-black/60 backdrop-blur-md border border-white/20 px-4 py-1.5 rounded-full shadow-lg min-w-0 h-auto cursor-pointer hover:bg-white/10 transition-colors"
                                                    >
                                                        {currentModel?.creation_date
                                                            ? new Date(currentModel.creation_date).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })
                                                            : "Sin fecha"}
                                                        <span className="ml-1 text-[10px] opacity-70">▲</span>
                                                    </Button>
                                                </DropdownTrigger>
                                                <DropdownMenu
                                                    aria-label="Seleccionar modelo"
                                                    className="w-full"
                                                    itemClasses={{
                                                        base: "data-[hover=true]:bg-white/10 text-white",
                                                    }}
                                                    selectionMode="single"
                                                    selectedKeys={new Set([currentIndexModel.toString()])}
                                                >
                                                    {models.map((mod, index) => (
                                                        <DropdownItem
                                                            key={index.toString()}
                                                            onClick={() => handleSelectModel(index)}
                                                            className={index === currentIndexModel ? "bg-white/20" : ""}
                                                            description={mod.name}
                                                        >
                                                            {mod.creation_date
                                                                ? new Date(mod.creation_date).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })
                                                                : "Sin fecha"}
                                                        </DropdownItem>
                                                    ))}
                                                </DropdownMenu>
                                            </Dropdown>
                                        </div>
                                        {/* Botones abajo */}
                                        {models.length > 1 && (
                                            <div className="flex justify-between w-full gap-2">
                                                <Button
                                                    onClick={handlePreviousModel}
                                                    disabled={currentIndexModel === 0}
                                                    className="min-w-0 px-4 h-9 border border-white/20 bg-black/60 backdrop-blur-md text-white rounded-full hover:bg-white/20 disabled:opacity-50 disabled:hover:bg-black/60 transition-all shadow-lg"
                                                    size="sm"
                                                >
                                                    ← Ant
                                                </Button>
                                                <Button
                                                    onClick={handleNextModel}
                                                    disabled={currentIndexModel === models.length - 1}
                                                    className="min-w-0 px-4 h-9 border border-white/20 bg-black/60 backdrop-blur-md text-white rounded-full hover:bg-white/20 disabled:opacity-50 disabled:hover:bg-black/60 transition-all shadow-lg"
                                                    size="sm"
                                                >
                                                    Sig →
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    {/* <Button onClick={handleCameraViewChange} className="text-sm md:text-sm border-none bg-black p-2 text-white h-8">
                                        <Eye></Eye>
                                        Cambiar Vista
                                    </Button> */}
                                </div>
                            )}

                            <div className={`fixed bottom-[calc(1vh+14px)] right-[calc(2vw+10px)] z-[9999] md:bottom-4 md:right-4 pointer-events-auto transition-all duration-300 ${
                                activeTerrainForDetail ? 'opacity-0 pointer-events-none sm:opacity-100 sm:pointer-events-auto' : 'opacity-100 pointer-events-auto'
                            }`}>
                                <a
                                    href="https://wa.me/+573019027822" // Reemplaza con tu número de WhatsApp
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center w-[40px] h-[40px] bg-green-500 rounded-full shadow-lg hover:bg-green-600 transition-colors"
                                >
                                    <Whatsapp className="text-white text-3xl md:text-4xl " />
                                </a>
                            </div>

                        </div>

                        {/* Branding */}
                        <div className={`fixed bottom-4 left-1/2 transform -translate-x-1/2 z-[9999] pointer-events-none transition-all duration-300 ${
                            activeTerrainForDetail ? 'opacity-0 sm:opacity-100' : 'opacity-100'
                        }`}>
                            <span className="text-[10px] text-white/40 font-medium tracking-widest uppercase">
                                by <span className="text-white/70">MyView_</span>
                            </span>
                        </div>
                    </div>

                    <Photo360Modal
                        url={photo360Url}
                        markers={view360Markers}
                        isOpen={isPhoto360ModalOpen}
                        isEditMode={isEditingMode}
                        onSaveYawOffset={handleSaveYawOffset}
                        onClose={() => {
                            setPhoto360Url(null);
                            setIsPhoto360ModalOpen(false);
                        }}
                    />

                    <TerrainDetailCard
                        terrain={activeTerrainForDetail}
                        projectInfo={projectInfo}
                        isOpen={Boolean(activeTerrainForDetail)}
                        onClose={() => setActiveTerrainForDetail(null)}
                        calculatedArea={activeTerrainForDetail ? terrainAreasMap[activeTerrainForDetail.id] : null}
                    />

                    {isEditingMode && (
                        <div className="absolute top-[110px] right-[15px] z-[100] bg-black/80 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-2xl flex flex-col gap-3 min-w-[320px] max-w-[350px] max-h-[calc(100dvh-130px)] overflow-y-auto text-white">
                            <div className="flex justify-between items-center border-b border-white/10 pb-2">
                                <span className="font-bold text-sm text-[#0CDBFF]">Gestión de Marcadores</span>
                                <span className="text-xs text-white/50">Modo Edición Activo</span>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs text-white/60 font-semibold">Tipo de Marcador:</label>
                                <div className="grid grid-cols-3 gap-2">
                                    <Button
                                        size="sm"
                                        variant={editMarkerType === 'area' ? 'solid' : 'bordered'}
                                        className={editMarkerType === 'area' ? 'bg-[#0CDBFF] text-black font-semibold text-xs' : 'text-white border-white/20 text-xs'}
                                        onClick={() => handleSetEditMarkerType('area')}
                                    >
                                        Área
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant={editMarkerType === '360' ? 'solid' : 'bordered'}
                                        className={editMarkerType === '360' ? 'bg-[#0CDBFF] text-black font-semibold text-xs' : 'text-white border-white/20 text-xs'}
                                        onClick={() => handleSetEditMarkerType('360')}
                                    >
                                        Vista 360
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant={editMarkerType === 'distance' ? 'solid' : 'bordered'}
                                        className={editMarkerType === 'distance' ? 'bg-[#0CDBFF] text-black font-semibold text-xs' : 'text-white border-white/20 text-xs'}
                                        onClick={() => handleSetEditMarkerType('distance')}
                                    >
                                        Distancia
                                    </Button>
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs text-white/60 font-semibold">Acción del Puntero:</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        size="sm"
                                        variant={editMarkersMode ? 'solid' : 'bordered'}
                                        className={editMarkersMode ? 'bg-green-500 text-white font-semibold' : 'text-white border-white/20'}
                                        onClick={() => setEditMarkersMode(true)}
                                    >
                                        ✏️ Colocar Puntos [C]
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant={!editMarkersMode ? 'solid' : 'bordered'}
                                        className={!editMarkersMode ? 'bg-[#0CDBFF] text-black font-semibold' : 'text-white border-white/20'}
                                        onClick={() => setEditMarkersMode(false)}
                                    >
                                        🌐 Mover Cámara [V]
                                    </Button>
                                </div>
                            </div>


                            {editMarkerType === 'area' && (
                                <div className="bg-white/5 border border-white/10 rounded-lg p-2.5 flex flex-col gap-2">
                                    <div className="flex justify-between text-xs">
                                        <span>Puntos trazados:</span>
                                        <span className="font-bold text-[#0CDBFF]">{currentTerrainMarkers.length}</span>
                                    </div>
                                    <p className="text-[11px] text-white/40 leading-normal">
                                        Haz clic sobre la superficie del modelo 3D para trazar los vértices del área (mínimo 3 puntos).
                                    </p>
                                    <Button
                                        size="sm"
                                        color="primary"
                                        className="w-full text-black font-semibold bg-[#0CDBFF]"
                                        disabled={currentTerrainMarkers.length < 3}
                                        onClick={handleAddTerrain}
                                    >
                                        Crear Terreno de Área
                                    </Button>
                                </div>
                            )}

                            {editMarkerType === '360' && (
                                <div className="bg-white/5 border border-white/10 rounded-lg p-2.5 flex flex-col gap-1.5 text-xs">
                                    <p className="text-white/40 text-[11px] leading-normal mb-1">
                                        Haz clic en cualquier punto del modelo 3D para colocar un marcador de Vista 360.
                                    </p>
                                </div>
                            )}

                            {editMarkerType === 'distance' && (
                                <div className="bg-white/5 border border-white/10 rounded-lg p-2.5 flex flex-col gap-2">
                                    <div className="flex justify-between text-xs">
                                        <span>Puntos medidos:</span>
                                        <span className="font-bold text-[#0CDBFF]">{distanceMarkers.length} / 2</span>
                                    </div>
                                    <p className="text-[11px] text-white/40 leading-normal">
                                        Haz clic sobre dos puntos en el relieve del modelo 3D para calcular la distancia lineal entre ellos.
                                    </p>
                                    {distanceMarkers.length === 2 && (
                                        <Button
                                            size="sm"
                                            color="danger"
                                            variant="flat"
                                            className="w-full text-white font-semibold"
                                            onClick={() => setDistanceMarkers([])}
                                        >
                                            Limpiar Medición
                                        </Button>
                                    )}
                                </div>
                            )}

                            <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
                                <label className="text-xs text-white/60 font-semibold">Cámara por Defecto:</label>
                                <Button
                                    size="sm"
                                    variant="bordered"
                                    className="text-white border-white/20 hover:bg-white/10 text-xs font-semibold"
                                    onClick={handleSetDefaultCamera}
                                >
                                    📸 Guardar Vista Actual por Defecto
                                </Button>
                            </div>

                            <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5">
                                <div className="flex flex-col gap-1">
                                    <div className="flex justify-between items-center">
                                        <label className="text-xs text-white/60 font-semibold">Orientación del Norte:</label>
                                        <span className="text-[11px] font-mono text-[#0CDBFF]">{Math.round(normalizeDegrees(northOffset))}°</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="0"
                                        max="359"
                                        value={Math.round(normalizeDegrees(northOffset))}
                                        onChange={(e) => {
                                            setNorthOffset(parseFloat(e.target.value) || 0);
                                        }}
                                        className="w-full cursor-pointer accent-[#0CDBFF]"
                                    />
                                </div>
                                <Button
                                    size="sm"
                                    variant="bordered"
                                    className="text-white border-white/20 hover:bg-white/10 text-xs font-semibold"
                                    onClick={handleSetCurrentAsNorth}
                                >
                                    🧭 Fijar Vista Actual como Norte
                                </Button>
                            </div>

                            {background360 && (
                                <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5">
                                    <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center">
                                            <label className="text-xs text-white/60 font-semibold">Rotación Horiz. Fondo 360:</label>
                                            <span className="text-[11px] font-mono text-[#0CDBFF]">{Math.round(background360Rotation * (180 / Math.PI))}°</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="-180"
                                            max="180"
                                            value={Math.round(background360Rotation * (180 / Math.PI))}
                                            onChange={(e) => {
                                                const deg = parseFloat(e.target.value);
                                                setBackground360Rotation(deg * (Math.PI / 180));
                                            }}
                                            className="w-full cursor-pointer accent-[#0CDBFF]"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center">
                                            <label className="text-xs text-white/60 font-semibold">Rotación Vert. Fondo 360:</label>
                                            <span className="text-[11px] font-mono text-[#0CDBFF]">{Math.round(background360RotationX * (180 / Math.PI))}°</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="-90"
                                            max="90"
                                            value={Math.round(background360RotationX * (180 / Math.PI))}
                                            onChange={(e) => {
                                                const deg = parseFloat(e.target.value);
                                                setBackground360RotationX(deg * (Math.PI / 180));
                                            }}
                                            className="w-full cursor-pointer accent-[#0CDBFF]"
                                        />
                                    </div>
                                </div>
                            )}

                            <CadastralEditorSection
                                modelId={currentModel?._id || currentModelId}
                                cadastralSnapshot={cadastralSnapshot}
                                geoAnchor={cadastralGeoAnchor}
                                onChangeGeoAnchor={setCadastralGeoAnchor}
                                onSnapshotUpdated={handleCadastralSnapshotUpdated}
                                onSnapshotDeleted={handleCadastralSnapshotDeleted}
                            />

                            {selectedTerrain && (
                                <div className="bg-white/5 border border-[#0CDBFF]/30 rounded-lg p-2.5 flex flex-col gap-2">
                                    <div className="flex justify-between items-center text-xs border-b border-white/10 pb-1">
                                        <span className="font-bold text-[#0CDBFF]">Editar Terreno</span>
                                        <Button
                                            size="sm"
                                            variant="light"
                                            className="text-white/40 hover:text-white text-[10px] h-6 min-w-0 px-2"
                                            onClick={() => {
                                                setSelectedTerrain(null);
                                                setSelectedMarker(null);
                                            }}
                                        >
                                            Cerrar
                                        </Button>
                                    </div>

                                    <Input
                                        size="sm"
                                        label="Nombre del Relleno"
                                        labelPlacement="outside"
                                        value={selectedTerrain.name || ""}
                                        placeholder={`Terreno ${selectedTerrain.id}`}
                                        onChange={(e) => handleUpdateTerrainName(e.target.value)}
                                        variant="bordered"
                                        className="text-white mt-4"
                                        classNames={{
                                            input: "text-white text-xs",
                                            label: "text-white/70 text-[10px]"
                                        }}
                                    />

                                    <div className="flex flex-col gap-1.5 mt-2">
                                        <label className="text-[10px] text-white/70 font-semibold">Estado Comercial:</label>
                                        <div className="grid grid-cols-3 gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateTerrainStatus('disponible')}
                                                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                                    (selectedTerrain.status || 'disponible') === 'disponible'
                                                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(0,255,127,0.2)]'
                                                        : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white'
                                                }`}
                                            >
                                                🟢 Disp.
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateTerrainStatus('reservado')}
                                                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                                    selectedTerrain.status === 'reservado'
                                                        ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-[0_0_10px_rgba(245,165,36,0.2)]'
                                                        : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white'
                                                }`}
                                            >
                                                🟡 Res.
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateTerrainStatus('vendido')}
                                                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                                                    selectedTerrain.status === 'vendido'
                                                        ? 'bg-red-500/25 border-red-400 text-red-300 shadow-[0_0_10px_rgba(239,68,68,0.2)]'
                                                        : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white'
                                                }`}
                                            >
                                                🔴 Vend.
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center">
                                            <label className="text-[10px] text-white/60 font-semibold">Puntos del Terreno:</label>
                                            <span className="text-[10px] text-white/40 font-mono">{selectedTerrain.markers.length} puntos</span>
                                        </div>

                                        <div className="max-h-[120px] overflow-y-auto border border-white/10 rounded bg-black/40 flex flex-col gap-0.5 p-1">
                                            {selectedTerrain.markers.map((marker, index) => {
                                                const isSelected = selectedMarker === marker.id;
                                                return (
                                                    <div
                                                        key={marker.id}
                                                        className={`flex justify-between items-center px-2 py-1 rounded text-xs transition-colors ${isSelected ? 'bg-[#0CDBFF]/20 border border-[#0CDBFF]/40 text-white' : 'hover:bg-white/5 text-white/70'
                                                            }`}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedMarker(marker.id)}
                                                            className="flex-1 text-left font-mono truncate font-semibold"
                                                        >
                                                            {marker.label || `Punto ${index + 1}`}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteMarkerFromTerrain(marker.id)}
                                                            className="text-red-400 hover:text-red-500 font-bold px-1.5 py-0.5"
                                                            title="Eliminar punto"
                                                        >
                                                            🗑️
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-1.5 mt-1">
                                        {editMarkersMode ? (
                                            <div className="flex items-center justify-center gap-1.5 py-1 px-2.5 bg-green-500/10 border border-green-500/30 rounded text-[11px] text-green-400 font-medium animate-pulse">
                                                <span>●</span> Modo añadir puntos activo. Clic en el 3D para añadir.
                                            </div>
                                        ) : (
                                            <Button
                                                size="sm"
                                                variant="bordered"
                                                className="w-full text-xs font-semibold h-7 border-[#0CDBFF]/30 text-[#0CDBFF] hover:bg-[#0CDBFF]/10"
                                                onClick={() => setEditMarkersMode(true)}
                                            >
                                                ✏️ Añadir Puntos al Terreno
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {selectedInfo && (
                                <div className="bg-white/5 border border-[#0CDBFF]/30 rounded-lg p-2.5 flex flex-col gap-2">
                                    <div className="flex justify-between items-center text-xs border-b border-white/10 pb-1">
                                        <span className="font-bold text-[#0CDBFF]">Editar Marcador</span>
                                        <Button
                                            size="sm"
                                            variant="light"
                                            className="text-white/40 hover:text-white text-[10px] h-6 min-w-0 px-2"
                                            onClick={() => setSelectedMarker(null)}
                                        >
                                            Cerrar
                                        </Button>
                                    </div>

                                    <Input
                                        size="sm"
                                        label="Etiqueta"
                                        labelPlacement="outside"
                                        value={selectedInfo.item.label || ""}
                                        onChange={(e) => handleUpdateMarkerLabel(e.target.value)}
                                        variant="bordered"
                                        className="text-white mt-4"
                                        classNames={{
                                            input: "text-white text-xs",
                                            label: "text-white/70 text-[10px]"
                                        }}
                                    />

                                    <div className="flex flex-col gap-1">
                                        <label className="text-[10px] text-white/60 font-semibold">Posición (X, Y, Z):</label>

                                        {['x', 'y', 'z'].map((axis, idx) => (
                                            <div key={axis} className="flex items-center gap-1">
                                                <span className="text-xs uppercase font-bold text-white/50 w-4">{axis}:</span>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    value={parseFloat(selectedInfo.item.position[idx]).toFixed(2)}
                                                    onChange={(e) => handleUpdateMarkerPosition(axis, e.target.value)}
                                                    className="flex-1 bg-black/40 border border-white/10 rounded px-2 py-0.5 text-xs text-white text-center focus:outline-none focus:border-[#0CDBFF]"
                                                />
                                                <Button
                                                    size="sm"
                                                    variant="flat"
                                                    className="min-w-0 w-6 h-6 bg-white/5 hover:bg-white/10 text-white text-xs rounded"
                                                    onClick={() => handleNudgeMarkerPosition(axis, 'down')}
                                                >
                                                    -
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="flat"
                                                    className="min-w-0 w-6 h-6 bg-white/5 hover:bg-white/10 text-white text-xs rounded"
                                                    onClick={() => handleNudgeMarkerPosition(axis, 'up')}
                                                >
                                                    +
                                                </Button>
                                            </div>
                                        ))}
                                    </div>

                                    {selectedInfo.type === '360' && (
                                        <Button
                                            size="sm"
                                            color="primary"
                                            className="w-full text-black font-semibold bg-[#0CDBFF] mt-1 text-xs h-7"
                                            onClick={() => {
                                                setPhoto360Url(selectedInfo.item.photo360);
                                                setIsPhoto360ModalOpen(true);
                                            }}
                                        >
                                            🧭 Calibrar Orientación 360
                                        </Button>
                                    )}

                                    <Button
                                        size="sm"
                                        color="danger"
                                        variant="flat"
                                        className="w-full text-xs font-semibold h-7 mt-1"
                                        onClick={handleDeleteSelectedMarker}
                                    >
                                        🗑️ Eliminar Marcador
                                    </Button>
                                </div>
                            )}

                            <div className="flex gap-2 border-t border-white/10 pt-2.5 mt-1">
                                <Button
                                    size="sm"
                                    className={`flex-1 font-semibold ${hasChanges ? 'bg-green-500 hover:bg-green-600 text-white' : 'bg-gray-600 text-gray-400 cursor-not-allowed opacity-50'}`}
                                    onClick={handleSaveButtonClick}
                                    isDisabled={!hasChanges}
                                    disabled={!hasChanges}
                                >
                                    Guardar Cambios
                                </Button>
                                <Button
                                    size="sm"
                                    variant="bordered"
                                    className="flex-1 border-white/20 text-white hover:bg-white/10 font-semibold"
                                    onClick={handleCancelEditing}
                                >
                                    Cancelar
                                </Button>
                            </div>
                        </div>
                    )}

                    <Modal
                        backdrop="blur"
                        placement="center"
                        isOpen={isAdd360ModalOpen}
                        onClose={() => setIsAdd360ModalOpen(false)}
                        className="bg-[#1A1F26]/90 text-white border border-white/10 shadow-2xl"
                    >
                        <ModalContent>
                            {(onClose) => (
                                <>
                                    <ModalHeader className="flex flex-col gap-1 text-white border-b border-white/10">
                                        <h2 className="font-bold text-lg">Añadir Vista 360</h2>
                                        <p className="text-xs text-white/50">Configura la información del punto de vista 360</p>
                                    </ModalHeader>
                                    <ModalBody className="py-4 flex flex-col gap-4">
                                        <Input
                                            label="Nombre de la Vista"
                                            placeholder="Ej. Sala de estar, Balcón principal"
                                            value={new360Label}
                                            onChange={(e) => setNew360Label(e.target.value)}
                                            variant="bordered"
                                            className="text-white"
                                            classNames={{
                                                input: "text-white",
                                                label: "text-white/70"
                                            }}
                                        />
                                        <div className="flex flex-col gap-2">
                                            <label className="text-sm text-white/70">Foto Panorámica 360:</label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => setNew360File(e.target.files[0])}
                                                className="text-sm text-white bg-white/5 border border-white/20 rounded-lg p-2"
                                            />
                                            <p className="text-[11px] text-white/40">Sube una imagen panorámica equirrectangular para la visualización 360.</p>
                                        </div>
                                    </ModalBody>
                                    <ModalFooter className="border-t border-white/10">
                                        <Button
                                            variant="light"
                                            className="text-white"
                                            onPress={onClose}
                                            disabled={isUploading360}
                                        >
                                            Cancelar
                                        </Button>
                                        <Button
                                            className="bg-[#0CDBFF] text-black font-semibold"
                                            onPress={handleSave360Marker}
                                            isLoading={isUploading360}
                                        >
                                            Agregar
                                        </Button>
                                    </ModalFooter>
                                </>
                            )}
                        </ModalContent>
                    </Modal>
                </div>)}
        </div>
    );
}


export default function WrappedApp() {

    return (
        <Suspense fallback={<SliderLoading />}>
            <App />
        </Suspense>
    )
}
