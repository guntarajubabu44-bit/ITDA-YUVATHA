import mongoose from 'mongoose';
import { APPLICATION_STATUS, APPLICATION_STATUS_LIST } from '../constants/application.js';

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: APPLICATION_STATUS_LIST,
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    opportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
    },
    itda: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      default: null,
    },
    status: {
      type: String,
      enum: APPLICATION_STATUS_LIST,
      default: APPLICATION_STATUS.APPLIED,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
    withdrawnAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Duplicate application prevention at database level
applicationSchema.index({ user: 1, opportunity: 1 }, { unique: true });
applicationSchema.index({ opportunity: 1, itda: 1, status: 1, createdAt: -1 });
applicationSchema.index({ user: 1, status: 1, createdAt: -1 });

export const Application = mongoose.model('Application', applicationSchema);
