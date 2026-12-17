import React, { useRef, useMemo, useState, memo } from 'react';
import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';

function Marker360({ position, label, onClick, preview, hidden = false, picture }) {
    const groupRef = useRef();
    const wrapRef = useRef(null);
    const cardRef = useRef(null);
    const labelRef = useRef(null);
    const compactPillRef = useRef(null);
    const lastScaleRef = useRef(-1);
    const lastCompactRef = useRef(null);
    const [hovered, setHovered] = useState(false);
    const hoveredRef = useRef(false);
    hoveredRef.current = hovered;
    const { camera } = useThree();

    // Elevar todo el marcador sumando altura a la posición Y
    const posX = position?.[0] || 0;
    const posY = position?.[1] || 0;
    const posZ = position?.[2] || 0;
    const adjustedPosition = useMemo(() => [posX, posY + 9, posZ], [posX, posY, posZ]);

    const finalImage = picture || '/images/lowprev.jpg';

    // Escala controlada + colapso a pin compacto 360° cuando la cámara está lejos (0 re-renders por frame)
    useFrame(() => {
        if (!groupRef.current || !wrapRef.current || hidden) return;
        const isHover = hoveredRef.current;
        let scale = 1;
        let compact = false;

        if (!isHover) {
            const distance = camera.position.distanceTo(groupRef.current.position);
            if (distance > 290) {
                compact = true;
                scale = Math.max(0.76, Math.min(0.95, 1.15 - distance * 0.0008));
            } else {
                scale = Math.max(0.76, Math.min(1.0, 1.06 - distance * 0.001));
            }
        }

        const rounded = Math.round(scale * 50) / 50;
        if (rounded !== lastScaleRef.current) {
            lastScaleRef.current = rounded;
            wrapRef.current.style.transform = `translateY(-50%) scale(${rounded})`;
        }
        if (compact !== lastCompactRef.current) {
            lastCompactRef.current = compact;
            if (cardRef.current) cardRef.current.style.display = compact ? 'none' : 'block';
            if (labelRef.current) labelRef.current.style.display = compact ? 'none' : 'inline-block';
            if (compactPillRef.current) compactPillRef.current.style.display = compact ? 'flex' : 'none';
        }
    });

    const handleClick = (e) => {
        e.stopPropagation();
        if (onClick) {
            onClick();
        }
    };

    // Si está oculto, no renderizar nada - DESPUÉS de los hooks
    if (hidden) {
        return null;
    }

    return (
        <group ref={groupRef} position={adjustedPosition}>
            <Html
                center
                style={{
                    pointerEvents: 'auto',
                }}
                zIndexRange={hovered ? [5200, 5000] : [4800, 4200]}
            >
                <div
                    ref={wrapRef}
                    className="marker360-group group"
                    onClick={handleClick}
                    onMouseEnter={() => setHovered(true)}
                    onMouseLeave={() => setHovered(false)}
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        cursor: 'pointer',
                        userSelect: 'none',
                        transform: 'translateY(-50%)',
                        transformOrigin: 'center bottom',
                        transition: 'transform 140ms ease-out',
                    }}
                >
                    {/* Pin compacto cuando la cámara está lejos */}
                    <div
                        ref={compactPillRef}
                        style={{
                            display: 'none',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '4px 8px',
                            borderRadius: 999,
                            background: 'rgba(2, 18, 27, 0.92)',
                            border: '1.5px solid #0CDBFF',
                            color: '#0CDBFF',
                            fontSize: 10,
                            fontWeight: 900,
                            letterSpacing: '0.04em',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.65), 0 0 12px rgba(12,219,255,0.45)',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        360°
                    </div>

                    {/* Tarjeta completa cuando la cámara está cerca o en hover */}
                    <div
                        ref={cardRef}
                        className="transition-all duration-200 group-hover:scale-110"
                        style={{
                            position: 'relative',
                            padding: 3,
                            borderRadius: 12,
                            background: 'linear-gradient(135deg, rgba(12,219,255,0.95), rgba(0,198,98,0.85))',
                            boxShadow: '0 6px 20px rgba(0,0,0,0.65), 0 0 16px rgba(12,219,255,0.45)',
                        }}
                    >
                        {finalImage ? (
                            <img
                                src={finalImage}
                                alt="preview 360"
                                className="marker360-preview block"
                                style={{
                                    width: 78,
                                    height: 44,
                                    objectFit: 'cover',
                                    borderRadius: 9,
                                }}
                            />
                        ) : (
                            <div
                                className="marker360-preview"
                                style={{
                                    width: 78,
                                    height: 44,
                                    background: 'rgba(2,18,27,0.85)',
                                    borderRadius: 9,
                                }}
                            />
                        )}
                        <span
                            style={{
                                position: 'absolute',
                                top: -7,
                                right: -7,
                                background: '#0CDBFF',
                                color: '#02121B',
                                fontSize: 9,
                                fontWeight: 900,
                                letterSpacing: '0.04em',
                                padding: '2px 5px',
                                borderRadius: 999,
                                border: '1.5px solid #02121B',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
                                lineHeight: 1,
                            }}
                        >
                            360°
                        </span>
                    </div>

                    {label && (
                        <span
                            ref={labelRef}
                            className="marker360-label transition-all duration-200 group-hover:border-[#0CDBFF]"
                            style={{
                                color: '#FFFFFF',
                                background: 'rgba(2, 14, 24, 0.88)',
                                backdropFilter: 'blur(6px)',
                                border: '1px solid rgba(12, 219, 255, 0.55)',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.55)',
                                padding: '3px 9px',
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 700,
                                marginTop: 5,
                                whiteSpace: 'nowrap',
                                letterSpacing: '0.02em',
                            }}
                        >
                            {label}
                        </span>
                    )}

                    <div
                        style={{
                            width: 2,
                            height: 10,
                            background: 'linear-gradient(to bottom, #0CDBFF, rgba(12,219,255,0.15))',
                            marginTop: 2,
                        }}
                    />
                    <div
                        style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: '#0CDBFF',
                            boxShadow: '0 0 10px rgba(12,219,255,0.9)',
                            border: '1.5px solid #FFFFFF',
                        }}
                    />
                </div>
            </Html>
        </group>
    );
}

export default memo(Marker360);