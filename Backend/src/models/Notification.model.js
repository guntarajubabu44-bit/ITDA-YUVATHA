import mongoose from 'mongoose';
import { NOTIFICATION_KINDS } from '../constants/notification.js';

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    opportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      default: null,
    },
    itda: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      default: null,
    },
    kind: {
      type: String,
      enum: NOTIFICATION_KINDS,
      default: 'opportunity_published',
    },
    title: {
      en: { type: String, required: true, trim: true },
      te: { type: String, trim: true, default: '' },
    },
    body: {
      en: { type: String, required: true, trim: true },
      te: { type: String, trim: true, default: '' },
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ opportunity: 1, kind: 1 });
notificationSchema.index(
  { user: 1, opportunity: 1, kind: 1 },
  {
    unique: true,
    partialFilterExpression: { opportunity: { $type: 'objectId' } },
  }
);

export const Notification = mongoose.model('Notification', notificationSchema);
