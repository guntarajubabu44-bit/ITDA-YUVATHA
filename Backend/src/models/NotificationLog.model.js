import mongoose from 'mongoose';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DELIVERY_STATUS,
  NOTIFICATION_KINDS,
} from '../constants/notification.js';

const notificationLogSchema = new mongoose.Schema(
  {
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    itdaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      default: null,
    },
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notification',
      default: null,
    },
    kind: {
      type: String,
      enum: NOTIFICATION_KINDS,
      default: 'opportunity_published',
    },
    channel: {
      type: String,
      enum: NOTIFICATION_CHANNELS,
      required: true,
    },
    status: {
      type: String,
      enum: NOTIFICATION_DELIVERY_STATUS,
      default: 'queued',
    },
    attempts: {
      type: Number,
      default: 0,
    },
    provider: {
      type: String,
      trim: true,
      default: '',
    },
    providerMessageId: {
      type: String,
      trim: true,
      default: '',
    },
    error: {
      type: String,
      trim: true,
      default: '',
    },
    deadLettered: {
      type: Boolean,
      default: false,
    },
    queuedAt: {
      type: Date,
      default: Date.now,
    },
    sentAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
    failedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Dedupe constraint: never queue/send twice to the same user for the same opportunity, channel, and kind
notificationLogSchema.index({ opportunityId: 1, userId: 1, channel: 1, kind: 1 }, { unique: true });
notificationLogSchema.index({ opportunityId: 1, channel: 1, status: 1 });
notificationLogSchema.index({ userId: 1, createdAt: -1 });
notificationLogSchema.index({ deadLettered: 1, status: 1 });

export const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);
