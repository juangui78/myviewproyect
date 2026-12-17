import mongoose from "mongoose";

const Schema = mongoose.Schema;

const cadastralSnapshotSchema = new Schema({
  idProyect: {
    type: Schema.Types.ObjectId,
    ref: 'Proyect',
    required: true,
    index: true,
  },
  idModel: {
    type: Schema.Types.ObjectId,
    ref: 'Model',
    required: true,
    index: true,
  },
  source: {
    type: String,
    enum: ['catastro_antioquia', 'manual_geojson', 'manual_kml'],
    default: 'catastro_antioquia',
  },
  sourceLabel: {
    type: String,
    default: 'Catastro Antioquia (Gobernación)',
  },
  fetchedAt: {
    type: Date,
    default: Date.now,
  },
  radiusMeters: {
    type: Number,
    default: 300,
  },
  queryParams: {
    lat: { type: Number },
    lng: { type: Number },
    npnFilter: { type: String, default: '' },
  },
  geoAnchor: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    baseElevation: { type: Number, default: 0 },
    offsetX: { type: Number, default: 0 },
    offsetZ: { type: Number, default: 0 },
    rotationOffset: { type: Number, default: 0 },
    scale: { type: Number, default: 1 },
  },
  summary: {
    ruralParcels: { type: Number, default: 0 },
    urbanParcels: { type: Number, default: 0 },
    constructions: { type: Number, default: 0 },
    contourLines: { type: Number, default: 0 },
    roads: { type: Number, default: 0 },
    streams: { type: Number, default: 0 },
    detectedBaseElevation: { type: Number, default: 0 },
  },
  layers: {
    parcels: { type: Array, default: [] },
    constructions: { type: Array, default: [] },
    contours: { type: Array, default: [] },
    roads: { type: Array, default: [] },
    streams: { type: Array, default: [] },
  },
});

cadastralSnapshotSchema.index({ idProyect: 1, idModel: 1 });

const CadastralSnapshot =
  mongoose.models?.CadastralSnapshot ||
  mongoose.model('CadastralSnapshot', cadastralSnapshotSchema);

export default CadastralSnapshot;
