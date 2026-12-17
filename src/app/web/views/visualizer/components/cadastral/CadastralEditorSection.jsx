'use client';
import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Button } from '@nextui-org/react';
import { toast } from 'sonner';
import {
  parseGoogleMapsOrCoords,
  parseKmlToGeoJson,
} from '../../utils/cadastralProjection';

const RADIUS_OPTIONS = [150, 300, 500, 800];

export default function CadastralEditorSection({
  modelId,
  cadastralSnapshot,
  geoAnchor,
  onChangeGeoAnchor,
  onSnapshotUpdated,
  onSnapshotDeleted,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [coordInput, setCoordInput] = useState('');
  const [npnFilter, setNpnFilter] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(300);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSavingAnchor, setIsSavingAnchor] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (geoAnchor?.lat && geoAnchor?.lng && !coordInput) {
      setCoordInput(`${geoAnchor.lat}, ${geoAnchor.lng}`);
    }
    if (cadastralSnapshot?.queryParams?.npnFilter && !npnFilter) {
      setNpnFilter(cadastralSnapshot.queryParams.npnFilter);
    }
    if (cadastralSnapshot?.radiusMeters) {
      setRadiusMeters(cadastralSnapshot.radiusMeters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cadastralSnapshot?._id]);

  const parsedCoords = parseGoogleMapsOrCoords(coordInput);

  const handleSyncAntioquia = async () => {
    if (!modelId) return;
    if (!parsedCoords && !npnFilter.trim()) {
      toast.error('Ingresa coordenadas (o un link de Google Maps) o un código predial NPN.');
      return;
    }

    try {
      setIsSyncing(true);
      const res = await axios.post('/api/controllers/cadastral/sync', {
        modelId,
        mode: 'antioquia',
        lat: parsedCoords?.lat,
        lng: parsedCoords?.lng,
        npnFilter: npnFilter.trim(),
        radiusMeters,
        baseElevation: geoAnchor?.baseElevation,
        offsetX: geoAnchor?.offsetX,
        offsetZ: geoAnchor?.offsetZ,
        rotationOffset: geoAnchor?.rotationOffset,
        scale: geoAnchor?.scale,
      });

      const { snapshot, warnings } = res.data;
      onSnapshotUpdated?.(snapshot);
      if (snapshot?.geoAnchor) {
        setCoordInput(`${snapshot.geoAnchor.lat}, ${snapshot.geoAnchor.lng}`);
      }

      const totalParcels =
        (snapshot?.summary?.ruralParcels || 0) + (snapshot?.summary?.urbanParcels || 0);
      toast.success(
        `Catastro sincronizado: ${totalParcels} predios y ${
          snapshot?.summary?.contourLines || 0
        } curvas IGAC guardadas en BD.`
      );
      if (Array.isArray(warnings) && warnings.length > 0) {
        toast.warning(warnings[0]);
      }
    } catch (error) {
      const msg =
        error.response?.data?.error ||
        error.message ||
        'No se pudo sincronizar con Catastro Antioquia.';
      toast.error(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleManualFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !modelId) return;
    e.target.value = '';

    try {
      setIsSyncing(true);
      const text = await file.text();
      const lower = file.name.toLowerCase();
      let geojson;
      let source = 'manual_geojson';

      if (lower.endsWith('.kml')) {
        geojson = parseKmlToGeoJson(text);
        source = 'manual_kml';
      } else {
        geojson = JSON.parse(text);
      }

      const res = await axios.post('/api/controllers/cadastral/sync', {
        modelId,
        mode: 'manual',
        source,
        geojson,
        lat: parsedCoords?.lat,
        lng: parsedCoords?.lng,
        baseElevation: geoAnchor?.baseElevation,
        offsetX: geoAnchor?.offsetX,
        offsetZ: geoAnchor?.offsetZ,
        rotationOffset: geoAnchor?.rotationOffset,
        scale: geoAnchor?.scale,
      });

      const { snapshot } = res.data;
      onSnapshotUpdated?.(snapshot);
      if (snapshot?.geoAnchor) {
        setCoordInput(`${snapshot.geoAnchor.lat}, ${snapshot.geoAnchor.lng}`);
      }
      toast.success(
        `Archivo importado: ${snapshot?.layers?.parcels?.length || 0} predios guardados en BD.`
      );
    } catch (error) {
      const msg =
        error.response?.data?.error ||
        error.message ||
        'No se pudo procesar el archivo GeoJSON / KML.';
      toast.error(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveCalibration = async () => {
    if (!cadastralSnapshot?._id && !modelId) return;
    try {
      setIsSavingAnchor(true);
      const targetId = cadastralSnapshot?._id || modelId;
      const res = await axios.patch(`/api/controllers/cadastral/${targetId}`, {
        geoAnchor,
      });
      if (res.data?.snapshot) {
        onSnapshotUpdated?.(res.data.snapshot);
      }
      toast.success('Calibración catastral guardada.');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Error guardando la calibración.');
    } finally {
      setIsSavingAnchor(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!cadastralSnapshot?._id && !modelId) return;
    if (!window.confirm('¿Eliminar el mapa catastral guardado de este proyecto?')) return;
    try {
      setIsSavingAnchor(true);
      const targetId = cadastralSnapshot?._id || modelId;
      await axios.delete(`/api/controllers/cadastral/${targetId}`);
      onSnapshotDeleted?.();
      toast.success('Mapa catastral eliminado.');
    } catch (error) {
      toast.error(error.response?.data?.error || 'No se pudo eliminar el snapshot.');
    } finally {
      setIsSavingAnchor(false);
    }
  };

  const updateAnchorField = (field, rawVal) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val)) return;
    onChangeGeoAnchor?.({
      ...(geoAnchor || {}),
      [field]: val,
    });
  };

  const totalParcels =
    (cadastralSnapshot?.summary?.ruralParcels || 0) +
    (cadastralSnapshot?.summary?.urbanParcels || 0);

  return (
    <div className="flex flex-col gap-2 border-t border-white/10 pt-2.5">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between w-full text-left group"
      >
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-white/80 font-semibold group-hover:text-[#0CDBFF] transition-colors">
            🗺️ Catastro Antioquia &amp; Cota
          </span>
          {cadastralSnapshot && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold">
              {totalParcels} predios
            </span>
          )}
        </div>
        <span className="text-[11px] text-white/50">{isExpanded ? '▲' : '▼'}</span>
      </button>

      {isExpanded && (
        <div className="flex flex-col gap-2.5 bg-white/5 border border-white/10 rounded-xl p-2.5">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-white/60 font-semibold">
              Coordenadas o link de Google Maps:
            </label>
            <input
              type="text"
              value={coordInput}
              onChange={(e) => setCoordInput(e.target.value)}
              placeholder="Ej: 6.3912, -75.2614 o URL Maps"
              className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#0CDBFF]"
            />
            {coordInput && (
              <span
                className={`text-[10px] ${
                  parsedCoords ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {parsedCoords
                  ? `✓ Lat: ${parsedCoords.lat.toFixed(6)}, Lng: ${parsedCoords.lng.toFixed(6)}`
                  : 'Formato no reconocido (usa lat, lng o enlace Google Maps)'}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-white/60 font-semibold">
              Código Predial / NPN / Etiqueta (opcional):
            </label>
            <input
              type="text"
              value={npnFilter}
              onChange={(e) => setNpnFilter(e.target.value)}
              placeholder="Ej: 052060001000000110098..."
              className="w-full bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-[#0CDBFF]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-white/60 font-semibold">Radio de consulta:</label>
            <div className="grid grid-cols-4 gap-1">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRadiusMeters(r)}
                  className={`py-1 rounded-lg text-[10px] font-bold border transition-all ${
                    radiusMeters === r
                      ? 'bg-[#0CDBFF]/20 border-[#0CDBFF] text-[#0CDBFF]'
                      : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  {r}m
                </button>
              ))}
            </div>
          </div>

          <Button
            size="sm"
            isLoading={isSyncing}
            onClick={handleSyncAntioquia}
            className="w-full bg-[#0CDBFF] text-black font-bold text-xs"
          >
            {cadastralSnapshot ? '🔄 Re-sincronizar Antioquia' : '🛰️ Consultar y Guardar'}
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".geojson,.json,.kml"
            className="hidden"
            onChange={handleManualFileChange}
          />
          <Button
            size="sm"
            variant="bordered"
            isDisabled={isSyncing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-white/20 text-white/85 hover:bg-white/10 text-[11px]"
          >
            📁 Importar GeoJSON / KML (Respaldo)
          </Button>

          {cadastralSnapshot && geoAnchor && (
            <div className="flex flex-col gap-2 border-t border-white/10 pt-2 mt-1">
              <span className="text-[10px] font-bold text-emerald-300 uppercase">
                Ajuste fino sobre el 3D
              </span>

              <SliderRow
                label="Desfase X (m)"
                value={geoAnchor.offsetX || 0}
                min={-80}
                max={80}
                step={0.5}
                unit="m"
                onChange={(v) => updateAnchorField('offsetX', v)}
              />
              <SliderRow
                label="Desfase Z (m)"
                value={geoAnchor.offsetZ || 0}
                min={-80}
                max={80}
                step={0.5}
                unit="m"
                onChange={(v) => updateAnchorField('offsetZ', v)}
              />
              <SliderRow
                label="Rotación"
                value={geoAnchor.rotationOffset || 0}
                min={-45}
                max={45}
                step={0.5}
                unit="°"
                onChange={(v) => updateAnchorField('rotationOffset', v)}
              />
              <SliderRow
                label="Escala"
                value={geoAnchor.scale || 1}
                min={0.85}
                max={1.15}
                step={0.005}
                unit="x"
                onChange={(v) => updateAnchorField('scale', v)}
              />

              <div className="flex items-center justify-between gap-2">
                <label className="text-[10px] text-white/60 font-semibold">
                  Cota base (MSNM):
                </label>
                <input
                  type="number"
                  step="1"
                  value={geoAnchor.baseElevation ?? 0}
                  onChange={(e) => updateAnchorField('baseElevation', e.target.value)}
                  className="w-24 bg-black/40 border border-white/15 rounded px-2 py-0.5 text-xs text-white text-right focus:outline-none focus:border-[#0CDBFF]"
                />
              </div>

              <div className="flex gap-1.5 pt-1">
                <Button
                  size="sm"
                  isLoading={isSavingAnchor}
                  onClick={handleSaveCalibration}
                  className="flex-1 bg-emerald-500 text-black font-bold text-[11px] h-7"
                >
                  💾 Guardar Ajuste
                </Button>
                <Button
                  size="sm"
                  color="danger"
                  variant="flat"
                  isDisabled={isSavingAnchor}
                  onClick={handleDeleteSnapshot}
                  className="text-[11px] font-semibold h-7 min-w-0 px-2.5"
                >
                  🗑️
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SliderRow({ label, value, min, max, step, unit, onChange }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex justify-between items-center text-[10px]">
        <span className="text-white/60">{label}</span>
        <span className="font-mono text-[#0CDBFF]">
          {Number(value).toFixed(step < 0.1 ? 3 : 1)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full cursor-pointer accent-[#0CDBFF]"
      />
    </div>
  );
}
