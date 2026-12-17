import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 140,
    match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 2000,
  },
  repositoryUrl: {
    type: String,
    trim: true,
    maxlength: 2048,
    validate: {
      validator(value) {
        if (value === undefined) return true;

        try {
          const url = new URL(value);
          return (url.protocol === 'http:' || url.protocol === 'https:')
            && Boolean(url.hostname)
            && !url.username
            && !url.password;
        } catch {
          return false;
        }
      },
      message: 'Repository URL must be a valid HTTP or HTTPS URL',
    },
  },
  owner: {
    type: String,
    trim: true,
    maxlength: 120,
  },
  status: {
    type: String,
    enum: ['active', 'archived'],
    default: 'active',
    required: true,
  },
  isArchived: {
    type: Boolean,
    default: false,
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

serviceSchema.index({ status: 1, createdAt: -1, _id: -1 });

const Service = mongoose.models.Service || mongoose.model('Service', serviceSchema);

export default Service;
