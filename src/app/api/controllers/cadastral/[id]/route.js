import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { AuthOptions } from "@/api/auth/[...nextauth]/route";
import { dbConnected } from "@/api/libs/mongoose";
import Model from "@/api/models/models";
import CadastralSnapshot from "@/api/models/cadastralSnapshot";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Identificador de snapshot o modelo inválido" },
        { status: 400 }
      );
    }

    await dbConnected();
    const objId = new mongoose.Types.ObjectId(id);

    const snapshot = await CadastralSnapshot.findOne({
      $or: [{ _id: objId }, { idModel: objId }, { idProyect: objId }],
    })
      .sort({ fetchedAt: -1 })
      .lean();

    if (!snapshot) {
      return NextResponse.json(
        { error: "No existe snapshot catastral para este recurso" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { snapshot },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET /api/controllers/cadastral/[id]:", error);
    return NextResponse.json(
      { error: "Error al obtener el snapshot catastral" },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const session = await getServerSession(AuthOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Identificador inválido" },
        { status: 400 }
      );
    }

    await dbConnected();
    const objId = new mongoose.Types.ObjectId(id);
    const body = await request.json();
    const { geoAnchor, propagateToProject = true } = body || {};

    if (!geoAnchor || typeof geoAnchor !== "object") {
      return NextResponse.json(
        { error: "Se requiere geoAnchor para actualizar calibración" },
        { status: 400 }
      );
    }

    const snapshot = await CadastralSnapshot.findOne({
      $or: [{ _id: objId }, { idModel: objId }, { idProyect: objId }],
    }).sort({ fetchedAt: -1 });

    if (!snapshot) {
      return NextResponse.json(
        { error: "Snapshot catastral no encontrado" },
        { status: 404 }
      );
    }

    const nextGeoAnchor = {
      lat: Number.isFinite(Number(geoAnchor.lat))
        ? Number(geoAnchor.lat)
        : snapshot.geoAnchor.lat,
      lng: Number.isFinite(Number(geoAnchor.lng))
        ? Number(geoAnchor.lng)
        : snapshot.geoAnchor.lng,
      baseElevation: Number.isFinite(Number(geoAnchor.baseElevation))
        ? Number(geoAnchor.baseElevation)
        : Number(snapshot.geoAnchor.baseElevation || 0),
      offsetX: Number.isFinite(Number(geoAnchor.offsetX))
        ? Number(geoAnchor.offsetX)
        : Number(snapshot.geoAnchor.offsetX || 0),
      offsetZ: Number.isFinite(Number(geoAnchor.offsetZ))
        ? Number(geoAnchor.offsetZ)
        : Number(snapshot.geoAnchor.offsetZ || 0),
      rotationOffset: Number.isFinite(Number(geoAnchor.rotationOffset))
        ? Number(geoAnchor.rotationOffset)
        : Number(snapshot.geoAnchor.rotationOffset || 0),
      scale:
        Number.isFinite(Number(geoAnchor.scale)) && Number(geoAnchor.scale) > 0
          ? Number(geoAnchor.scale)
          : Number(snapshot.geoAnchor.scale || 1),
    };

    snapshot.geoAnchor = nextGeoAnchor;
    await snapshot.save();

    if (propagateToProject !== false) {
      await Model.updateMany(
        { idProyect: snapshot.idProyect },
        { $set: { "cadastralConfig.geoAnchor": nextGeoAnchor } }
      );
    } else {
      await Model.updateOne(
        { _id: snapshot.idModel },
        { $set: { "cadastralConfig.geoAnchor": nextGeoAnchor } }
      );
    }

    return NextResponse.json(
      {
        message: "Calibración catastral actualizada",
        geoAnchor: nextGeoAnchor,
        snapshot,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en PATCH /api/controllers/cadastral/[id]:", error);
    return NextResponse.json(
      { error: "Error al actualizar la calibración catastral" },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const session = await getServerSession(AuthOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: "Identificador inválido" },
        { status: 400 }
      );
    }

    await dbConnected();
    const objId = new mongoose.Types.ObjectId(id);

    const snapshot = await CadastralSnapshot.findOneAndDelete({
      $or: [{ _id: objId }, { idModel: objId }],
    });

    if (!snapshot) {
      return NextResponse.json(
        { error: "Snapshot catastral no encontrado" },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const propagate = searchParams.get("propagate") !== "false";

    const resetPayload = {
      "cadastralConfig.hasSnapshot": false,
      "cadastralConfig.snapshotId": null,
      "cadastralConfig.parcelCount": 0,
    };

    if (propagate) {
      await Model.updateMany({ idProyect: snapshot.idProyect }, { $set: resetPayload });
    } else {
      await Model.updateOne({ _id: snapshot.idModel }, { $set: resetPayload });
    }

    return NextResponse.json(
      { message: "Snapshot catastral eliminado correctamente" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error en DELETE /api/controllers/cadastral/[id]:", error);
    return NextResponse.json(
      { error: "Error al eliminar el snapshot catastral" },
      { status: 500 }
    );
  }
}
