import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { AuthOptions } from "@/api/auth/[...nextauth]/route";
import { dbConnected } from "@/api/libs/mongoose";
import Model from "@/api/models/models";
import CadastralSnapshot from "@/api/models/cadastralSnapshot";
import {
  fetchAntioquiaCadastral,
  normalizeManualGeoJSON,
} from "@/api/libs/antioquiaCadastral";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const session = await getServerSession(AuthOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await dbConnected();
    const body = await request.json();
    const {
      modelId,
      mode = "antioquia",
      lat,
      lng,
      radiusMeters = 300,
      npnFilter = "",
      baseElevation,
      offsetX,
      offsetZ,
      rotationOffset,
      scale,
      geojson,
      source = "manual_geojson",
      propagateToProject = true,
    } = body || {};

    if (!modelId || !mongoose.Types.ObjectId.isValid(modelId)) {
      return NextResponse.json(
        { error: "ID de modelo inválido" },
        { status: 400 }
      );
    }

    const model = await Model.findById(modelId);
    if (!model) {
      return NextResponse.json(
        { error: "Modelo no encontrado" },
        { status: 404 }
      );
    }

    const existingAnchor = model.cadastralConfig?.geoAnchor || {};
    let resultData;
    let resolvedSource = "catastro_antioquia";
    let resolvedSourceLabel = "Catastro Antioquia (Gobernación / IGAC)";
    let warnings = [];

    if (mode === "manual") {
      if (!geojson) {
        return NextResponse.json(
          { error: "Se requiere el objeto GeoJSON para importación manual" },
          { status: 400 }
        );
      }
      const rawSize = JSON.stringify(geojson).length;
      if (rawSize > 4 * 1024 * 1024) {
        return NextResponse.json(
          { error: "El archivo excede el tamaño máximo permitido (4 MB)" },
          { status: 400 }
        );
      }

      resultData = normalizeManualGeoJSON(geojson, { lat, lng });
      const totalFeatures =
        resultData.layers.parcels.length +
        resultData.layers.constructions.length +
        resultData.layers.contours.length +
        resultData.layers.roads.length +
        resultData.layers.streams.length;

      if (totalFeatures === 0) {
        return NextResponse.json(
          { error: "No se encontraron polígonos ni líneas válidas en el archivo" },
          { status: 400 }
        );
      }

      resolvedSource = source === "manual_kml" ? "manual_kml" : "manual_geojson";
      resolvedSourceLabel =
        resolvedSource === "manual_kml"
          ? "Importación manual (KML)"
          : "Importación manual (GeoJSON)";
    } else {
      try {
        resultData = await fetchAntioquiaCadastral({
          lat,
          lng,
          radiusMeters,
          npnFilter,
        });
      } catch (err) {
        return NextResponse.json(
          { error: err.message || "Parámetros inválidos para consulta catastral" },
          { status: 400 }
        );
      }

      warnings = resultData.warnings || [];
      if (resultData.allFailed) {
        return NextResponse.json(
          {
            error:
              "No fue posible conectar con los servidores de Catastro Antioquia en este momento. Si ya tenías un snapshot guardado, se conservó intacto.",
            warnings,
          },
          { status: 502 }
        );
      }
    }

    const parsedBaseElev = Number(baseElevation);
    const finalBaseElevation =
      Number.isFinite(parsedBaseElev) && baseElevation !== "" && baseElevation !== null && baseElevation !== undefined
        ? parsedBaseElev
        : existingAnchor.baseElevation || resultData.summary?.detectedBaseElevation || 0;

    const finalGeoAnchor = {
      lat: resultData.resolvedCenter.lat,
      lng: resultData.resolvedCenter.lng,
      baseElevation: finalBaseElevation,
      offsetX: Number.isFinite(Number(offsetX)) ? Number(offsetX) : Number(existingAnchor.offsetX || 0),
      offsetZ: Number.isFinite(Number(offsetZ)) ? Number(offsetZ) : Number(existingAnchor.offsetZ || 0),
      rotationOffset: Number.isFinite(Number(rotationOffset))
        ? Number(rotationOffset)
        : Number(existingAnchor.rotationOffset || 0),
      scale:
        Number.isFinite(Number(scale)) && Number(scale) > 0
          ? Number(scale)
          : Number(existingAnchor.scale || 1),
    };

    const now = new Date();
    const snapshot = await CadastralSnapshot.findOneAndUpdate(
      { idModel: model._id },
      {
        $set: {
          idProyect: model.idProyect,
          idModel: model._id,
          source: resolvedSource,
          sourceLabel: resolvedSourceLabel,
          fetchedAt: now,
          radiusMeters: resultData.radiusMeters || Number(radiusMeters) || 300,
          queryParams: {
            lat: resultData.resolvedCenter.lat,
            lng: resultData.resolvedCenter.lng,
            npnFilter: String(npnFilter || "").trim(),
          },
          geoAnchor: finalGeoAnchor,
          summary: resultData.summary,
          layers: resultData.layers,
        },
      },
      { upsert: true, new: true }
    );

    const cadastralConfig = {
      hasSnapshot: true,
      snapshotId: snapshot._id,
      source: resolvedSource,
      sourceLabel: resolvedSourceLabel,
      fetchedAt: now,
      parcelCount: resultData.layers.parcels.length,
      geoAnchor: finalGeoAnchor,
    };

    if (propagateToProject !== false) {
      await Model.updateMany(
        { idProyect: model.idProyect },
        { $set: { cadastralConfig } }
      );
    } else {
      await Model.updateOne({ _id: model._id }, { $set: { cadastralConfig } });
    }

    return NextResponse.json(
      {
        message: "Snapshot catastral sincronizado y guardado correctamente",
        snapshot,
        cadastralConfig,
        warnings,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en POST /api/controllers/cadastral/sync:", error);
    return NextResponse.json(
      { error: "Error interno al sincronizar datos catastrales" },
      { status: 500 }
    );
  }
}
