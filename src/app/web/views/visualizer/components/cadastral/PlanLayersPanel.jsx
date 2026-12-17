'use client';
import React from 'react';

const INTERVAL_OPTIONS = [1, 2, 5, 10];

export default function PlanLayersPanel({
  isOpen,
  onClose,
  showContours,
  onToggleContours,
  contourInterval,
  onChangeContourInterval,
  isBlueprintMode,
  onToggleBlueprintMode,
  hasCadastral,
  showCadastral,
  onToggleCadastral,
  cadastralSnapshot,
  cadastralGeoAnchor,
  cadastralVisibility,
  onToggleCadastralLayer,
  selectedParcel,
  onCloseSelectedParcel,
}) {
  if (!isOpen && !selectedParcel) return null;

  const baseElev = Number(cadastralGeoAnchor?.baseElevation || 0);
  const summary = cadastralSnapshot?.summary || {};
  const totalParcels = (summary.ruralParcels || 0) + (summary.urbanParcels || 0);

  return (
    <div className="fixed top-[68px] sm:top-[74px] left-[10px] sm:left-[15px] z-[45] flex flex-col gap-2 max-w-[275px] sm:max-w-[295px] pointer-events-none">
      {isOpen && (
        <div className="pointer-events-auto bg-black/80 backdrop-blur-md border border-white/15 rounded-2xl p-3 shadow-2xl text-white flex flex-col gap-2.5 max-h-[calc(100dvh-290px)] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0CDBFF]" />
              <span className="text-xs font-bold tracking-wide text-[#0CDBFF] uppercase">
                Plano y Capas
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-white/50 hover:text-white text-xs px-1.5 py-0.5 rounded hover:bg-white/10"
                title="Ocultar panel de capas"
              >
                ✕
              </button>
            )}
          </div>

          {/* Modo Plano Técnico */}
          <div className="flex items-center justify-between gap-2 bg-white/5 rounded-xl px-2.5 py-2 border border-white/10">
            <div className="flex flex-col">
              <span className="text-xs font-semibold">Vista Plano Técnico (2D)</span>
              <span className="text-[10px] text-white/50">
                Planta cenital + contraste de líneas
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleBlueprintMode}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                isBlueprintMode
                  ? 'bg-[#0CDBFF] text-black shadow-[0_0_10px_rgba(12,219,255,0.45)]'
                  : 'bg-white/10 text-white/75 hover:bg-white/20'
              }`}
            >
              {isBlueprintMode ? 'Activo' : 'Activar'}
            </button>
          </div>

          {/* Curvas de Nivel GPU */}
          <div className="flex flex-col gap-2 bg-white/5 rounded-xl px-2.5 py-2 border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-xs font-semibold">Curvas de Nivel (3D)</span>
                <span className="text-[10px] text-white/50">
                  {baseElev > 0
                    ? `Ref. ${baseElev} msnm · cada ${contourInterval} m`
                    : `Equidistancia cada ${contourInterval} m`}
                </span>
              </div>
              <button
                type="button"
                onClick={onToggleContours}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                  showContours
                    ? 'bg-[#0CDBFF] text-black shadow-[0_0_10px_rgba(12,219,255,0.45)]'
                    : 'bg-white/10 text-white/75 hover:bg-white/20'
                }`}
              >
                {showContours ? 'On' : 'Off'}
              </button>
            </div>

            {showContours && (
              <div className="flex items-center gap-1 pt-0.5">
                <span className="text-[10px] text-white/50 mr-1">Paso:</span>
                {INTERVAL_OPTIONS.map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => onChangeContourInterval(step)}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                      contourInterval === step
                        ? 'bg-[#0CDBFF]/20 border-[#0CDBFF] text-[#0CDBFF]'
                        : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {step}m
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Capas Catastrales */}
          {hasCadastral && (
            <div className="flex flex-col gap-1.5 bg-white/5 rounded-xl px-2.5 py-2 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold">Mapa Catastral</span>
                  <span className="text-[10px] text-white/50">
                    {totalParcels} predios guardados en BD
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onToggleCadastral}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                    showCadastral
                      ? 'bg-emerald-400 text-black shadow-[0_0_10px_rgba(16,185,129,0.45)]'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  {showCadastral ? 'Visible' : 'Oculto'}
                </button>
              </div>

              {showCadastral && (
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <LayerChip
                    label="Predios"
                    colorClass="bg-[#00F0FF]"
                    active={cadastralVisibility?.parcels !== false}
                    onClick={() => onToggleCadastralLayer('parcels')}
                  />
                  <LayerChip
                    label="Etiquetas"
                    colorClass="bg-[#0CDBFF]"
                    active={cadastralVisibility?.labels !== false}
                    onClick={() => onToggleCadastralLayer('labels')}
                  />
                  {(summary.contourLines > 0 || cadastralSnapshot?.layers?.contours?.length > 0) && (
                    <LayerChip
                      label="Curvas IGAC"
                      colorClass="bg-amber-400"
                      active={Boolean(cadastralVisibility?.officialContours)}
                      onClick={() => onToggleCadastralLayer('officialContours')}
                    />
                  )}
                  {(summary.constructions > 0 || cadastralSnapshot?.layers?.constructions?.length > 0) && (
                    <LayerChip
                      label="Construcciones"
                      colorClass="bg-orange-400"
                      active={cadastralVisibility?.constructions !== false}
                      onClick={() => onToggleCadastralLayer('constructions')}
                    />
                  )}
                  {(summary.roads > 0 || cadastralSnapshot?.layers?.roads?.length > 0) && (
                    <LayerChip
                      label="Vías"
                      colorClass="bg-slate-200"
                      active={Boolean(cadastralVisibility?.roads)}
                      onClick={() => onToggleCadastralLayer('roads')}
                    />
                  )}
                  {(summary.streams > 0 || cadastralSnapshot?.layers?.streams?.length > 0) && (
                    <LayerChip
                      label="Drenajes"
                      colorClass="bg-sky-400"
                      active={Boolean(cadastralVisibility?.streams)}
                      onClick={() => onToggleCadastralLayer('streams')}
                    />
                  )}
                </div>
              )}

              {cadastralSnapshot?.sourceLabel && (
                <div className="text-[9px] text-white/40 pt-1 border-t border-white/10 flex justify-between gap-2">
                  <span className="truncate">{cadastralSnapshot.sourceLabel}</span>
                  {cadastralSnapshot.fetchedAt && (
                    <span className="shrink-0">
                      {new Date(cadastralSnapshot.fetchedAt).toLocaleDateString('es-CO')}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Ficha Predial al seleccionar un predio */}
      {selectedParcel && (
        <div className="pointer-events-auto bg-black/85 backdrop-blur-md border border-[#0CDBFF]/40 rounded-2xl p-3 shadow-2xl text-white flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-1.5">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-[#0CDBFF] font-bold">
                Ficha Predial · {selectedParcel.kind === 'urbano' ? 'Urbano' : 'Rural'}
              </span>
              <h4 className="text-xs font-bold text-white leading-snug">
                Predio {selectedParcel.label || selectedParcel.code}
              </h4>
            </div>
            <button
              type="button"
              onClick={onCloseSelectedParcel}
              className="text-white/50 hover:text-white text-xs px-1.5 py-0.5 rounded hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
            <div className="col-span-2">
              <span className="text-white/45 block text-[9px] uppercase">Código / NPN</span>
              <span className="font-mono text-[10px] text-white/90 break-all">
                {selectedParcel.code}
              </span>
            </div>
            <div>
              <span className="text-white/45 block text-[9px] uppercase">Área catastral</span>
              <span className="font-semibold text-emerald-300">
                {Number(selectedParcel.areaM2 || 0).toLocaleString('es-CO', {
                  maximumFractionDigits: 1,
                })}{' '}
                m²
              </span>
              {selectedParcel.areaM2 >= 10000 && (
                <span className="block text-[9px] text-white/50">
                  ({(selectedParcel.areaM2 / 10000).toFixed(2)} ha)
                </span>
              )}
            </div>
            <div>
              <span className="text-white/45 block text-[9px] uppercase">Perímetro</span>
              <span className="font-semibold text-white">
                {Number(selectedParcel.perimeterM || 0).toLocaleString('es-CO', {
                  maximumFractionDigits: 1,
                })}{' '}
                m
              </span>
            </div>
            {selectedParcel.ficha && (
              <div>
                <span className="text-white/45 block text-[9px] uppercase">Ficha</span>
                <span className="text-white/85">{selectedParcel.ficha}</span>
              </div>
            )}
            {selectedParcel.matricula && (
              <div>
                <span className="text-white/45 block text-[9px] uppercase">Matrícula</span>
                <span className="text-white/85">{selectedParcel.matricula}</span>
              </div>
            )}
            {selectedParcel.vereda && (
              <div className="col-span-2">
                <span className="text-white/45 block text-[9px] uppercase">Vereda</span>
                <span className="text-white/85">{selectedParcel.vereda}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LayerChip({ label, colorClass, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all text-left ${
        active
          ? 'bg-white/15 border-white/30 text-white'
          : 'bg-black/30 border-white/10 text-white/45 hover:text-white/75'
      }`}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${active ? colorClass : 'bg-white/25'}`} />
      <span className="truncate">{label}</span>
    </button>
  );
}
