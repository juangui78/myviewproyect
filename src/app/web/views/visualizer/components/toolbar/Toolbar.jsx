'use client'
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Button, Tooltip, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from "@nextui-org/react";
import MoonIcon from '@/web/global_components/icons/MoonIcon.jsx';
import SunIcon from '@/web/global_components/icons/SunIcon.jsx';
import { WireframeIcon } from '@/web/global_components/icons/WireframeIcon';
import { ElevationIcon } from '@/web/global_components/icons/ElevationIcon';

const CameraIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

const LayersIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 12 12 17 22 12" />
    <polyline points="2 17 12 22 22 17" />
  </svg>
);

const EyeIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);

const RotateIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38" />
  </svg>
);

const GridIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
  </svg>
);

const FloorPlanIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 21V9" />
    <path d="M15 9v4" />
    <path d="M9 15h6" />
  </svg>
);

const ContourIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 17c3-4 6-4 9 0s6 4 9 0" />
    <path d="M3 12c3-4 6-4 9 0s6 4 9 0" />
    <path d="M3 7c3-4 6-4 9 0s6 4 9 0" />
  </svg>
);

const CadastralMapIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
    <line x1="9" y1="3" x2="9" y2="18" />
    <line x1="15" y1="6" x2="15" y2="21" />
  </svg>
);

const RulerMeasureIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
    <path d="m14.5 12.5 2-2" />
    <path d="m11.5 9.5 2-2" />
    <path d="m8.5 6.5 2-2" />
    <path d="m17.5 15.5 2-2" />
  </svg>
);

const SettingsIcon = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const Toolbar = ({
  onToggleLight,
  onMeasureDistance,
  isMeasuringDistance = false,
  lightMode,
  showTerrains,
  areTerrainsVisible = true,
  isWireframe = false,
  onToggleWireframe,
  isElevationMode = false,
  onToggleElevation,
  currentView = '3d',
  onChangeView,
  canEdit = false,
  isEditingMode = false,
  onToggleEditingMode,
  isAutoRotate = false,
  onToggleAutoRotate,
  showBackground360 = true,
  onToggleBackground360,
  hasBackground360 = false,
  onExportSchematicPdf,
  isGeneratingPdf = false,
  showContours = false,
  onToggleContours,
  showCadastral = false,
  onToggleCadastral,
  hasCadastral = false,
  isBlueprintMode = false,
  onToggleBlueprintMode,
}) => {
  const toolbarRef = useRef(null);
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsTouchDevice(window.matchMedia('(pointer: coarse)').matches);
    }
  }, []);

  const checkScroll = () => {
    if (!toolbarRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = toolbarRef.current;
    setShowLeftFade(scrollLeft > 4);
    setShowRightFade(scrollLeft < scrollWidth - clientWidth - 4);
  };

  useEffect(() => {
    checkScroll();
    const el = toolbarRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
    }
    window.addEventListener('resize', checkScroll, { passive: true });
    return () => {
      if (el) el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, []);

  const getMaskStyle = () => {
    if (showLeftFade && showRightFade) {
      return {
        maskImage: 'linear-gradient(to right, transparent 0px, #000 16px, #000 calc(100% - 16px), transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to right, transparent 0px, #000 16px, #000 calc(100% - 16px), transparent 100%)'
      };
    }
    if (showLeftFade) {
      return {
        maskImage: 'linear-gradient(to right, transparent 0px, #000 16px, #000 100%)',
        WebkitMaskImage: 'linear-gradient(to right, transparent 0px, #000 16px, #000 100%)'
      };
    }
    if (showRightFade) {
      return {
        maskImage: 'linear-gradient(to right, #000 0px, #000 calc(100% - 16px), transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to right, #000 0px, #000 calc(100% - 16px), transparent 100%)'
      };
    }
    return {};
  };

  // Opciones de cámara (oculta "Vista Libre" en pantallas táctiles porque requiere pointerLock)
  const viewItems = useMemo(() => {
    const items = [
      { key: '3d', label: 'Vista 3D Orbital', icon: '🌐' },
      { key: 'plant', label: 'Vista de Planta (Cenital)', icon: '🔲' },
      { key: 'isometric', label: 'Vista Isométrica', icon: '📐' },
    ];
    if (!isTouchDevice) {
      items.push({ key: 'free', label: 'Vista Libre (WASD)', icon: '🎮' });
    }
    return items;
  }, [isTouchDevice]);

  // Menú agrupado de Capas y Análisis Técnico (solo incluye los handlers realmente disponibles)
  const layerItems = useMemo(() => {
    const items = [];
    if (onToggleContours) {
      items.push({
        key: 'contours',
        label: 'Curvas de Nivel',
        active: showContours,
        accent: 'cyan',
        icon: <ContourIcon className="w-4 h-4 shrink-0" />,
        action: onToggleContours,
      });
    }
    if (onToggleCadastral && (hasCadastral || canEdit)) {
      items.push({
        key: 'cadastral',
        label: hasCadastral ? 'Mapa Catastral' : 'Configurar Mapa Catastral',
        active: showCadastral,
        accent: 'emerald',
        icon: <CadastralMapIcon className="w-4 h-4 shrink-0" />,
        action: onToggleCadastral,
      });
    }
    if (onToggleBlueprintMode) {
      items.push({
        key: 'blueprint',
        label: 'Modo Plano Técnico (2D)',
        active: isBlueprintMode,
        accent: 'cyan',
        icon: <FloorPlanIcon className="w-4 h-4 shrink-0" />,
        action: onToggleBlueprintMode,
      });
    }
    if (onToggleElevation) {
      items.push({
        key: 'elevation',
        label: 'Espectro de Altura',
        active: isElevationMode,
        accent: 'cyan',
        icon: <ElevationIcon className="w-4 h-4 shrink-0" />,
        action: onToggleElevation,
      });
    }
    if (onToggleWireframe) {
      items.push({
        key: 'wireframe',
        label: 'Modo Wireframe',
        active: isWireframe,
        accent: 'cyan',
        icon: <WireframeIcon className="w-4 h-4 shrink-0" />,
        action: onToggleWireframe,
      });
    }
    if (onToggleBackground360) {
      items.push({
        key: 'grid-bg',
        label: hasBackground360 ? 'Rejilla 3D (ocultar 360°)' : 'Rejilla 3D de Fondo',
        active: !showBackground360,
        accent: 'cyan',
        icon: <GridIcon className="w-4 h-4 shrink-0" />,
        action: onToggleBackground360,
      });
    }
    return items;
  }, [
    onToggleContours, showContours,
    onToggleCadastral, hasCadastral, canEdit, showCadastral,
    onToggleBlueprintMode, isBlueprintMode,
    onToggleElevation, isElevationMode,
    onToggleWireframe, isWireframe,
    onToggleBackground360, hasBackground360, showBackground360,
  ]);

  const activeLayersCount = useMemo(
    () => layerItems.filter((item) => item.active).length,
    [layerItems]
  );

  const handleLayerAction = (key) => {
    const found = layerItems.find((item) => item.key === key);
    if (found?.action) found.action();
  };

  return (
    <div
      ref={toolbarRef}
      style={getMaskStyle()}
      className="flex h-10 gap-1 sm:gap-1.5 px-2.5 sm:px-3 rounded-full bg-black/65 backdrop-blur-md border border-white/20 shadow-lg items-center transition-all hover:bg-black/75 max-w-[calc(100vw-115px)] sm:max-w-none overflow-x-auto overflow-y-hidden scrollbar-hide flex-nowrap shrink-0 sm:shrink touch-pan-x"
    >
      {/* 1. Vistas de cámara */}
      {onChangeView && (
        <Tooltip content="Cambiar Vista de Cámara" placement="bottom" className="text-black bg-white/90 backdrop-blur shadow-sm">
          <div className="shrink-0">
            <Dropdown placement="bottom-start" className="bg-[#05101A]/95 backdrop-blur-md border border-white/15 text-white rounded-xl shadow-2xl">
              <DropdownTrigger>
                <Button
                  isIconOnly
                  size="md"
                  variant="light"
                  aria-label="Cambiar Vista de Cámara"
                  className={`rounded-full transition-colors h-8 w-8 shrink-0 ${
                    currentView !== '3d'
                      ? 'bg-[#0CDBFF] text-black hover:bg-[#0CDBFF]/85 shadow-[0_0_10px_rgba(12,219,255,0.4)]'
                      : 'text-white hover:bg-white/20'
                  }`}
                >
                  <CameraIcon className="w-[18px] h-[18px] drop-shadow-sm" />
                </Button>
              </DropdownTrigger>
              <DropdownMenu
                aria-label="Opciones de Vista"
                variant="flat"
                items={viewItems}
                onAction={(key) => onChangeView(String(key))}
                className="p-1.5"
              >
                {(item) => (
                  <DropdownItem
                    key={item.key}
                    className={`rounded-lg text-xs py-2 ${
                      currentView === item.key
                        ? 'bg-[#0CDBFF]/15 text-[#0CDBFF] font-semibold'
                        : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                    </span>
                  </DropdownItem>
                )}
              </DropdownMenu>
            </Dropdown>
          </div>
        </Tooltip>
      )}

      {/* 2. Capas y Análisis Técnico (agrupado en 1 menú limpio) */}
      {layerItems.length > 0 && (
        <Tooltip content="Capas y Análisis Técnico" placement="bottom" className="text-black bg-white/90 backdrop-blur shadow-sm">
          <div className="shrink-0 relative">
            <Dropdown placement="bottom" className="bg-[#05101A]/95 backdrop-blur-md border border-white/15 text-white rounded-xl shadow-2xl min-w-[230px]">
              <DropdownTrigger>
                <Button
                  isIconOnly
                  size="md"
                  variant="light"
                  aria-label="Capas y Análisis Técnico"
                  className={`rounded-full transition-colors h-8 w-8 shrink-0 relative ${
                    activeLayersCount > 0
                      ? 'bg-[#0CDBFF] text-black hover:bg-[#0CDBFF]/85 shadow-[0_0_10px_rgba(12,219,255,0.4)]'
                      : 'text-white hover:bg-white/20'
                  }`}
                >
                  <LayersIcon className="w-[18px] h-[18px] drop-shadow-sm" />
                </Button>
              </DropdownTrigger>
              <DropdownMenu
                aria-label="Capas y Modos de Análisis"
                variant="flat"
                closeOnSelect={false}
                items={layerItems}
                onAction={(key) => handleLayerAction(String(key))}
                className="p-1.5"
              >
                {(item) => (
                  <DropdownItem
                    key={item.key}
                    className={`rounded-lg text-xs py-2 ${
                      item.active
                        ? item.accent === 'emerald'
                          ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                          : 'bg-[#0CDBFF]/15 text-[#0CDBFF] font-semibold'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-full border ${
                          item.active
                            ? item.accent === 'emerald'
                              ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-300'
                              : 'bg-[#0CDBFF]/20 border-[#0CDBFF]/40 text-[#0CDBFF]'
                            : 'bg-white/5 border-white/10 text-white/40'
                        }`}
                      >
                        {item.active ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </DropdownItem>
                )}
              </DropdownMenu>
            </Dropdown>
            {activeLayersCount > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-0.5 -right-0.5 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00C662] text-[#02121B] text-[9px] font-extrabold leading-none flex items-center justify-center ring-[1.5px] ring-black/80 shadow-sm"
              >
                {activeLayersCount}
              </span>
            )}
          </div>
        </Tooltip>
      )}

      {/* 3. Medir distancia entre 2 puntos (Regla) */}
      {onMeasureDistance && (
        <Tooltip
          content={isMeasuringDistance ? "Salir de Medición" : "Medir Distancia (2 puntos)"}
          placement="bottom"
          className="text-black bg-white/90 backdrop-blur shadow-sm"
        >
          <Button
            isIconOnly
            size="md"
            variant="light"
            aria-label="Medir Distancia"
            onClick={onMeasureDistance}
            className={`rounded-full transition-colors h-8 w-8 shrink-0 ${
              isMeasuringDistance
                ? 'bg-[#0CDBFF] text-black hover:bg-[#0CDBFF]/85 shadow-[0_0_10px_rgba(12,219,255,0.4)]'
                : 'text-white hover:bg-white/20'
            }`}
          >
            <RulerMeasureIcon className="w-[18px] h-[18px] drop-shadow-sm" />
          </Button>
        </Tooltip>
      )}

      <span className="w-px h-4 bg-white/15 shrink-0 mx-0.5" aria-hidden="true" />

      {/* 3. Mostrar / Ocultar marcadores */}
      {showTerrains && (
        <Tooltip
          content={areTerrainsVisible ? "Ocultar marcadores" : "Mostrar marcadores"}
          placement="bottom"
          className="text-black bg-white/90 backdrop-blur shadow-sm"
        >
          <Button
            isIconOnly
            size="md"
            variant="light"
            aria-label={areTerrainsVisible ? "Ocultar marcadores" : "Mostrar marcadores"}
            onClick={showTerrains}
            className={`rounded-full transition-colors h-8 w-8 shrink-0 ${
              areTerrainsVisible
                ? 'text-[#0CDBFF] bg-[#0CDBFF]/15 hover:bg-[#0CDBFF]/25'
                : 'text-white/45 hover:text-white hover:bg-white/15'
            }`}
          >
            {areTerrainsVisible ? (
              <EyeIcon className="w-[18px] h-[18px] drop-shadow-sm" />
            ) : (
              <EyeOffIcon className="w-[18px] h-[18px] drop-shadow-sm" />
            )}
          </Button>
        </Tooltip>
      )}

      {/* 4. Iluminación */}
      {onToggleLight && (
        <Tooltip
          content={lightMode === 'sunset' ? "Cambiar a luz de día" : "Cambiar a atardecer"}
          placement="bottom"
          className="text-black bg-white/90 backdrop-blur shadow-sm"
        >
          <Button
            isIconOnly
            size="md"
            variant="light"
            aria-label="Cambiar Iluminación"
            onClick={onToggleLight}
            className="text-white hover:bg-white/20 rounded-full transition-colors h-8 w-8 shrink-0"
          >
            {lightMode === 'sunset' ? <SunIcon className="w-5 h-5 drop-shadow-sm" /> : <MoonIcon className="w-5 h-5 drop-shadow-sm" />}
          </Button>
        </Tooltip>
      )}

      {/* 5. Autorrotación 360° */}
      {onToggleAutoRotate && (
        <Tooltip
          content={isAutoRotate ? "Pausar Autorrotación" : "Iniciar Autorrotación 360°"}
          placement="bottom"
          className="text-black bg-white/90 backdrop-blur shadow-sm"
        >
          <Button
            isIconOnly
            size="md"
            variant="light"
            aria-label="Autorrotación"
            onClick={onToggleAutoRotate}
            className={`rounded-full transition-colors h-8 w-8 shrink-0 ${
              isAutoRotate
                ? 'bg-[#0CDBFF] text-black hover:bg-[#0CDBFF]/85 shadow-[0_0_10px_rgba(12,219,255,0.4)]'
                : 'text-white hover:bg-white/20'
            }`}
          >
            <RotateIcon className="w-[18px] h-[18px] drop-shadow-sm" />
          </Button>
        </Tooltip>
      )}

      {/* Exportar PDF (solo si alguna vista lo pasa) */}
      {onExportSchematicPdf && (
        <Tooltip
          content={isGeneratingPdf ? "Generando PDF..." : "Descargar Plano Esquemático (PDF)"}
          placement="bottom"
          className="text-black bg-white/90 backdrop-blur shadow-sm"
        >
          <Button
            isIconOnly
            size="md"
            variant="light"
            aria-label="Descargar Plano Esquemático (PDF)"
            isLoading={isGeneratingPdf}
            onClick={onExportSchematicPdf}
            className="text-white hover:bg-white/20 rounded-full transition-colors h-8 w-8 shrink-0 hover:text-[#0CDBFF]"
          >
            <FloorPlanIcon className="w-[18px] h-[18px] drop-shadow-sm" />
          </Button>
        </Tooltip>
      )}

      {/* 6. Configuración del modelo (marcadores, catastro, norte — solo editores) */}
      {canEdit && onToggleEditingMode && (
        <>
          <span className="w-px h-4 bg-white/15 shrink-0 mx-0.5" aria-hidden="true" />
          <Tooltip
            content={isEditingMode ? "Cerrar Configuración" : "Configuración del Modelo"}
            placement="bottom"
            className="text-black bg-white/90 backdrop-blur shadow-sm"
          >
            <Button
              isIconOnly
              size="md"
              variant="light"
              aria-label="Configuración del Modelo"
              onClick={onToggleEditingMode}
              className={`rounded-full transition-colors h-8 w-8 shrink-0 ${
                isEditingMode
                  ? 'bg-[#0CDBFF] text-black hover:bg-[#0CDBFF]/85 shadow-[0_0_10px_rgba(12,219,255,0.4)]'
                  : 'text-white hover:bg-white/20'
              }`}
            >
              <SettingsIcon className="w-[18px] h-[18px] drop-shadow-sm" />
            </Button>
          </Tooltip>
        </>
      )}
    </div>
  );
};

export default React.memo(Toolbar);
