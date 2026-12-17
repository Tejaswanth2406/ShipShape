import mongoose from 'mongoose';

const incidentStatuses = ['open', 'investigating', 'monitoring', 'resolved', 'closed'];

const statusHistorySchema = new mongoose.Schema({
  fromStatus: {
    type: String,
    enum: incidentStatuses,
    default: null,
  },
  toStatus: {
    type: String,
    enum: incidentStatuses,
    required: true,
  },
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  changedAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
  note: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
});

const investigationNoteSchema = new mongoose.Schema({
  content: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 4000,
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
});

const resolutionHistorySchema = new mongoose.Schema({
  resolution: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 4000,
  },
  resolvedAt: {
    type: Date,
    required: true,
  },
  reopenedAt: {
    type: Date,
    required: true,
  },
  reopenedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
});

const incidentSchema = new mongoose.Schema({
  incidentNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    maxlength: 40,
    match: /^INC-\d{8}-[A-F\d]{12}$/,
  },
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200,
  },
  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 5000,
  },
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true,
  },
  release: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Release',
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    required: true,
  },
  status: {
    type: String,
    enum: incidentStatuses,
    default: 'open',
    required: true,
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  resolution: {
    type: String,
    trim: true,
    maxlength: 4000,
  },
  resolvedAt: Date,
  closedAt: Date,
  statusHistory: {
    type: [statusHistorySchema],
    default: [],
  },
  investigationNotes: {
    type: [investigationNoteSchema],
    default: [],
  },
  resolutionHistory: {
    type: [resolutionHistorySchema],
    default: [],
  },
}, {
  timestamps: true,
});

incidentSchema.index({ service: 1, createdAt: -1 });
incidentSchema.index({ release: 1, createdAt: -1 });
incidentSchema.index({ severity: 1, status: 1, createdAt: -1 });
incidentSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
incidentSchema.index({ reportedBy: 1, createdAt: -1 });

const Incident = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);

export default Incident;
