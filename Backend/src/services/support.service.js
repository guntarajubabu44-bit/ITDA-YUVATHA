import crypto from 'node:crypto';
import { logger } from '../config/logger.js';
import { TICKET_STATUS } from '../constants/support.js';
import { SupportTicket } from '../models/SupportTicket.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginatedResult, escapeRegex, parseListQuery } from '../utils/pagination.js';

function generateTicketNumber() {
  const year = new Date().getUTCFullYear();
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TKT-${year}-${code}`;
}

function assertAdminItdaTicketAccess(ticket, itdaScope) {
  if (!itdaScope) return;
  const ticketItda = ticket.itda?._id
    ? String(ticket.itda._id)
    : ticket.itda
      ? String(ticket.itda)
      : null;

  if (!ticketItda || ticketItda !== String(itdaScope)) {
    throw new ApiError(403, 'ITDA admins cannot access support tickets outside their ITDA');
  }
}

function applyTicketStatusTimestamps(ticket, nextStatus) {
  const now = new Date();
  ticket.status = nextStatus;
  if (nextStatus === TICKET_STATUS.RESOLVED && !ticket.resolvedAt) {
    ticket.resolvedAt = now;
  }
  if (nextStatus === TICKET_STATUS.CLOSED) {
    ticket.closedAt = now;
  }
}

export async function createSupportTicket(payload, authUser) {
  const dbUser = authUser?.id ? await User.findById(authUser.id).select('itda').lean() : null;
  const itdaId = dbUser?.itda || authUser.itdaId || null;

  const created = await SupportTicket.create({
    ticketNumber: generateTicketNumber(),
    user: authUser.id,
    itda: itdaId,
    category: payload.category,
    priority: payload.priority,
    subject: payload.subject,
    description: payload.description,
    preferredTimeWindow: payload.preferredTimeWindow || null,
    status: TICKET_STATUS.OPEN,
  });

  return SupportTicket.findById(created._id).populate('itda', 'name nameTe code').lean();
}

export async function createPublicContact(payload) {
  const created = await SupportTicket.create({
    ticketNumber: generateTicketNumber(),
    submitterName: payload.name,
    submitterEmail: payload.email,
    category: 'technical',
    priority: 'medium',
    subject: 'Website support request',
    description: payload.message,
    status: TICKET_STATUS.OPEN,
  });
  return { ticketNumber: created.ticketNumber, received: true };
}

export async function listMyTickets(userId, query = {}) {
  const filter = { user: userId };
  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ subject: regex }, { description: regex }, { ticketNumber: regex }];
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'updatedAt', 'priority', 'status'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('itda', 'name nameTe code')
      .lean(),
    SupportTicket.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}

export async function getMyTicketById(ticketId, userId) {
  const doc = await SupportTicket.findOne({ _id: ticketId, user: userId })
    .populate('itda', 'name nameTe code')
    .populate('responses.sender', 'fullName role')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'Support ticket not found');
  }
  return doc;
}

export async function addYouthTicketResponse(ticketId, message, authUser) {
  const ticket = await SupportTicket.findOne({ _id: ticketId, user: authUser.id });
  if (!ticket) {
    throw new ApiError(404, 'Support ticket not found');
  }
  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Cannot reply to a closed support ticket');
  }

  ticket.responses.push({
    message,
    sender: authUser.id,
    senderRole: authUser.role,
    createdAt: new Date(),
  });
  await ticket.save();

  return SupportTicket.findById(ticket._id)
    .populate('itda', 'name nameTe code')
    .populate('responses.sender', 'fullName role')
    .lean();
}

export async function listAdminTickets(query = {}, itdaScope = null) {
  const filter = {};

  if (itdaScope) {
    filter.itda = itdaScope;
  } else if (query.itda) {
    filter.itda = query.itda;
  }

  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.priority) filter.priority = query.priority;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ subject: regex }, { description: regex }, { ticketNumber: regex }];
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'updatedAt', 'priority', 'status'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total] = await Promise.all([
    SupportTicket.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('user', 'fullName mobile email')
      .populate('itda', 'name nameTe code')
      .lean(),
    SupportTicket.countDocuments(filter),
  ]);

  return buildPaginatedResult({ items, total, page, limit });
}

export async function getAdminTicketById(ticketId, itdaScope = null) {
  const doc = await SupportTicket.findById(ticketId)
    .populate('user', 'fullName mobile email')
    .populate('itda', 'name nameTe code')
    .populate('responses.sender', 'fullName role')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'Support ticket not found');
  }
  assertAdminItdaTicketAccess(doc, itdaScope);
  return doc;
}

export async function addAdminTicketResponse(
  ticketId,
  { message, status },
  adminUser,
  itdaScope = null
) {
  const ticket = await SupportTicket.findById(ticketId);
  if (!ticket) {
    throw new ApiError(404, 'Support ticket not found');
  }
  assertAdminItdaTicketAccess(ticket, itdaScope);

  ticket.responses.push({
    message,
    sender: adminUser.id,
    senderRole: adminUser.role,
    createdAt: new Date(),
  });
  ticket.assignedTo = adminUser.id;

  if (status) {
    applyTicketStatusTimestamps(ticket, status);
  } else if (ticket.status === TICKET_STATUS.OPEN) {
    applyTicketStatusTimestamps(ticket, TICKET_STATUS.IN_PROGRESS);
  }

  await ticket.save();

  logger.info('[AUDIT] Support ticket responded', {
    action: 'support.ticket.respond',
    actorId: adminUser.id,
    actorRole: adminUser.role,
    ticketId: String(ticket._id),
    status: ticket.status,
  });

  return getAdminTicketById(ticket._id, itdaScope);
}

export async function updateAdminTicketStatus(ticketId, status, adminUser, itdaScope = null) {
  const ticket = await SupportTicket.findById(ticketId);
  if (!ticket) {
    throw new ApiError(404, 'Support ticket not found');
  }
  assertAdminItdaTicketAccess(ticket, itdaScope);

  applyTicketStatusTimestamps(ticket, status);
  ticket.assignedTo = adminUser.id;
  await ticket.save();

  logger.info('[AUDIT] Support ticket status updated', {
    action: 'support.ticket.status',
    actorId: adminUser.id,
    actorRole: adminUser.role,
    ticketId: String(ticket._id),
    status,
  });

  return getAdminTicketById(ticket._id, itdaScope);
}
