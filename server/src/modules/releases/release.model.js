import mongoose from 'mongoose';

const checklistItemSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
  required: {
    type: Boolean,
    default: true,
  },
  status: {
    type: String,
    enum: ['pending', 'passed', 'failed'],
    default: 'pending',
    required: true,
  },
  notes: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

const blockerSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true,
  },
  status: {
    type: String,
    enum: ['open', 'resolved'],
    default: 'open',
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required() {
      return this.status === 'resolved';
    },
  },
  resolvedAt: {
    type: Date,
    required() {
      return this.status === 'resolved';
    },
  },
});

const readinessSummarySchema = new mongoose.Schema({
  totalChecks: { type: Number, default: 0, min: 0 },
  passedChecks: { type: Number, default: 0, min: 0 },
  pendingChecks: { type: Number, default: 0, min: 0 },
  failedChecks: { type: Number, default: 0, min: 0 },
  openBlockers: { type: Number, default: 0, min: 0 },
  criticalBlockers: { type: Number, default: 0, min: 0 },
  requiredChecks: { type: Number, default: 0, min: 0 },
  incompleteRequiredChecks: { type: Number, default: 0, min: 0 },
  failedRequiredChecks: { type: Number, default: 0, min: 0 },
}, { _id: false });

const readinessSchema = new mongoose.Schema({
  score: { type: Number, default: 0, min: 0, max: 100 },
  isReady: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['in_progress', 'blocked', 'ready'],
    default: 'in_progress',
  },
  evaluatedAt: { type: Date, default: Date.now },
  summary: { type: readinessSummarySchema, default: () => ({}) },
}, { _id: false });

const releaseSchema = new mongoose.Schema({
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true,
  },
  version: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 2000,
  },
  status: {
    type: String,
    enum: ['draft', 'in_progress', 'ready', 'blocked', 'deployed', 'cancelled'],
    default: 'draft',
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  checklist: {
    type: [checklistItemSchema],
    default: [],
  },
  blockers: {
    type: [blockerSchema],
    default: [],
  },
  readiness: {
    type: readinessSchema,
    default: () => ({}),
  },
}, {
  timestamps: true,
});

releaseSchema.index({ service: 1, version: 1 }, { unique: true });
releaseSchema.index({ status: 1, createdAt: -1, _id: -1 });
releaseSchema.index({ service: 1, createdAt: -1 });

const Release = mongoose.models.Release || mongoose.model('Release', releaseSchema);

export default Release;
