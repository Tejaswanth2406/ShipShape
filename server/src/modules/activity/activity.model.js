import mongoose from 'mongoose';
import {
  activityActionValues,
  activityEntityTypeValues,
} from './activity.constants.js';

const activitySchema = new mongoose.Schema({
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    immutable: true,
  },
  action: {
    type: String,
    enum: activityActionValues,
    required: true,
    immutable: true,
  },
  entityType: {
    type: String,
    enum: activityEntityTypeValues,
    required: true,
    immutable: true,
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    immutable: true,
  },
  entityName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200,
    immutable: true,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 500,
    immutable: true,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({}),
    immutable: true,
  },
  createdAt: {
    type: Date,
    required: true,
    default: Date.now,
    immutable: true,
  },
}, {
  minimize: false,
  strict: 'throw',
  versionKey: false,
});

activitySchema.index({ createdAt: -1 });
activitySchema.index({ actor: 1, createdAt: -1 });
activitySchema.index({ entityType: 1, entityId: 1 });
activitySchema.index({ action: 1, createdAt: -1 });

const rejectDeletion = function rejectActivityDeletion() {
  throw new Error('Activity records are append-only');
};

activitySchema.pre('deleteOne', { document: true, query: false }, rejectDeletion);
activitySchema.pre('deleteOne', { document: false, query: true }, rejectDeletion);
activitySchema.pre('deleteMany', rejectDeletion);
activitySchema.pre('findOneAndDelete', rejectDeletion);
activitySchema.pre('findOneAndRemove', rejectDeletion);

const Activity = mongoose.models.Activity || mongoose.model('Activity', activitySchema);

export default Activity;
