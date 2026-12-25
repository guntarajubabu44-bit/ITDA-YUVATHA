import mongoose from 'mongoose';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUS,
  TICKET_STATUS_LIST,
} from '../constants/support.js';

const ticketResponseSchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    submitterName: { type: String, trim: true, maxlength: 120, default: '' },
    submitterEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    itda: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Itda',
      default: null,
    },
    relatedOpportunity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      default: null,
    },
    slaDueAt: { type: Date, default: null },
    preferredTimeWindow: { type: String, enum: ['morning', 'afternoon', 'evening'], default: null },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
      default: 'other',
    },
    priority: {
      type: String,
      enum: TICKET_PRIORITIES,
      default: 'medium',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: TICKET_STATUS_LIST,
      default: TICKET_STATUS.OPEN,
    },
    responses: {
      type: [ticketResponseSchema],
      default: [],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

supportTicketSchema.index({ user: 1, status: 1, createdAt: -1 });
supportTicketSchema.index({ itda: 1, status: 1, createdAt: -1 });

export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema);
