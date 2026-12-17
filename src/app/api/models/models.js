import mongoose from "mongoose";

mongoose.models = {};

const Schema = mongoose.Schema;

const models_schema = new Schema({
  name: {
    type: String,
    required: [true, "is required"],
    max: [50, "max length exceded"],
    min: [5, "min length required"],
    trim: true,

  },
  description: {
    type: String,
    required: false,
    max: [200, "max length exceded"],
    min: [5, "min length required"],
    trim: true,

  },
  model: {
    url: {
      type: String,
      required: true
    },
    previewUrl: {
      type: String,
      required: false
    },
    mobileUrl: {
      type: String,
      required: false
    },
    originalUrl: {
      type: String,
      required: false
    }
  },
  idProyect: {
    type: Schema.Types.ObjectId,
    ref: 'Proyect',
    required: true
  },
  terrains : {
    type : Array,
    required : false
  },
  markers : {
    type : Array,
    required : false
  },
  background360 : {
    type : String,
    required : false
  },
  background360Rotation: {
    type: Number,
    required: false,
    default: 0
  },
  background360RotationX: {
    type: Number,
    required: false,
    default: 0
  },
  northOffset: {
    type: Number,
    required: false,
    default: 0
  },
  creation_date: {
    type: Date,
    default: Date.now
  },
  version_notes: {
    type: String,
    required: false,
    trim: true,
  },
  updated_by: {
    type: String,
    required: false,
  },
  notes_updated_at: {
    type: Date,
    required: false,
  },
  updated_at: {
    type: Date,
    default: Date.now,
    required: false,
  },
  defaultCamera: {
    position: {
      type: [Number],
      required: false
    },
    target: {
      type: [Number],
      required: false
    }
  },
  cadastralConfig: {
    hasSnapshot: {
      type: Boolean,
      default: false
    },
    snapshotId: {
      type: Schema.Types.ObjectId,
      ref: 'CadastralSnapshot',
      required: false
    },
    source: {
      type: String,
      required: false
    },
    sourceLabel: {
      type: String,
      required: false
    },
    fetchedAt: {
      type: Date,
      required: false
    },
    parcelCount: {
      type: Number,
      default: 0
    },
    geoAnchor: {
      lat: {
        type: Number,
        required: false
      },
      lng: {
        type: Number,
        required: false
      },
      baseElevation: {
        type: Number,
        default: 0
      },
      offsetX: {
        type: Number,
        default: 0
      },
      offsetZ: {
        type: Number,
        default: 0
      },
      rotationOffset: {
        type: Number,
        default: 0
      },
      scale: {
        type: Number,
        default: 1
      }
    }
  },

});

const Model = mongoose.model.Model ?? mongoose.model('Model', models_schema);
export default Model;
