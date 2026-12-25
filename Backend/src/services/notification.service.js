import mongoose from 'mongoose';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';
import { NOTIFICATION_KINDS } from '../constants/notification.js';
import { Notification } from '../models/Notification.model.js';
import { NotificationLog } from '../models/NotificationLog.model.js';
import { Opportunity } from '../models/Opportunity.model.js';
import { User } from '../models/User.model.js';
import { enqueueNotificationDelivery } from '../queues/notification.queue.js';
import { emitAdminDashboardCounters, emitNotificationReadSync, emitNotificationToUser } from '../sockets/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginatedResult, parseListQuery } from '../utils/pagination.js';
import { streamEligibleYouthBatches } from './eligibility.service.js';
import { notificationChannelAllowed, orderedAllowedChannels } from './notificationPolicy.js';

function assertAdminItdaAccess(opportunity, itdaScope) {
  if (!itdaScope) return;
  const oppItda = opportunity.itda ? String(opportunity.itda) : null;
  if (opportunity.isAllItdas || oppItda !== String(itdaScope)) {
    throw new ApiError(403, 'ITDA admins cannot access notification reports outside their ITDA');
  }
}

export function buildOpportunityNotificationMessage(opportunity, kind = 'opportunity_published') {
  const titleEn = opportunity.title?.en || 'New Opportunity';
  const titleTe = opportunity.title?.te || titleEn;
  const lastDateStr = opportunity.lastDate
    ? new Date(opportunity.lastDate).toISOString().slice(0, 10)
    : '';

  if (kind === 'reminder_3d') {
    return {
      title: {
        en: `3 Days Left: ${titleEn}`,
        te: `3 రోజులు మాత్రమే: ${titleTe}`,
      },
      body: {
        en: `Last date to apply for "${titleEn}" (${opportunity.category}) is ${lastDateStr}.`,
        te: `"${titleTe}" దరఖాస్తు చివరి తేదీ ${lastDateStr}.`,
      },
    };
  }

  if (kind === 'reminder_1d') {
    return {
      title: {
        en: `Last Day Tomorrow: ${titleEn}`,
        te: `రేపే చివరి తేదీ: ${titleTe}`,
      },
      body: {
        en: `Final reminder: "${titleEn}" closes on ${lastDateStr}. Apply now!`,
        te: `చివరి రిమైండర్: "${titleTe}" ${lastDateStr} న ముగుస్తుంది.`,
      },
    };
  }

  return {
    title: {
      en: `New ${opportunity.type}: ${titleEn}`,
      te: `కొత్త అవకాశం: ${titleTe}`,
    },
    body: {
      en: `${opportunity.category} opportunity published${lastDateStr ? `. Apply by ${lastDateStr}` : ''}.`,
      te: `${opportunity.category} అవకాశం విడుదలైంది${lastDateStr ? `. చివరి తేదీ: ${lastDateStr}` : ''}.`,
    },
  };
}

function buildChannelPayload(channel, user, opportunity, message, notificationId, kind) {
  const lang = user.language === 'te' ? 'te' : 'en';
  const localizedTitle = message.title[lang] || message.title.en;
  const localizedBody = message.body[lang] || message.body.en;

  switch (channel) {
    case 'push':
      return {
        tokens: user.deviceTokens || [],
        title: localizedTitle,
        body: localizedBody,
        data: {
          opportunityId: String(opportunity._id),
          notificationId: String(notificationId),
          kind,
          type: opportunity.type,
        },
      };
    case 'sms':
      return {
        to: user.mobile,
        templateId: env.sms.msg91NotificationTemplateId,
        message: `YUVATHA AP: ${localizedTitle}. ${localizedBody}`,
      };
    case 'whatsapp':
      return {
        to: user.mobile,
        templateName: env.whatsapp.notificationTemplateName,
        templateLanguage: env.whatsapp.notificationTemplateLanguage,
        templateParams: [localizedTitle, localizedBody, opportunity.applyLink || ''],
        message: `*YUVATHA AP*\n${localizedTitle}\n${localizedBody}`,
      };
    case 'email':
      return {
        to: user.email,
        subject: `[YUVATHA AP] ${localizedTitle}`,
        text: `${localizedTitle}\n\n${localizedBody}\n\nApply Link: ${opportunity.applyLink || 'Check YUVATHA AP Portal'}`,
      };
    default:
      return {};
  }
}

/**
 * Matches eligible youth for a published opportunity, creates deduped in-app notifications,
 * and enqueues BullMQ delivery jobs per enabled channel respecting user preferences.
 */
export async function dispatchOpportunityNotifications(
  opportunity,
  {
    kind = 'opportunity_published',
    referenceDate = new Date(),
    batchSize = 500,
    awaitFallback = false,
    retryOptions = {},
  } = {}
) {
  if (!NOTIFICATION_KINDS.includes(kind)) {
    throw new ApiError(400, `Unsupported notification kind: ${kind}`);
  }

  const opportunityId = opportunity._id;
  const oppItdaId =
    opportunity.isAllItdas || opportunity.itda === 'all'
      ? null
      : opportunity.itda?._id || opportunity.itda || null;

  const message = buildOpportunityNotificationMessage(opportunity, kind);

  let inAppCreated = 0;
  let jobsQueued = 0;
  let skippedDuplicates = 0;
  let realtimeDelivered = 0;

  const matchSummary = await streamEligibleYouthBatches(opportunity, {
    batchSize,
    referenceDate,
    onBatch: async (youthBatch) => {
      for (const user of youthBatch) {
        const prefs = user.notificationPreferences || {};
        const reminders = user.reminderPreferences || {};
        if (kind === 'reminder_3d' && reminders.threeDay === false) continue;
        if (kind === 'reminder_1d' && reminders.oneDay === false) continue;
        let notificationDocId = null;
        let deliveredRealtime = false;

        // 1. In-app notification (deduped via upsert on { user, opportunity, kind })
        if (prefs.web !== false) {
          const notifResult = await Notification.updateOne(
            { user: user._id, opportunity: opportunityId, kind },
            {
              $setOnInsert: {
                user: user._id,
                opportunity: opportunityId,
                itda: user.itda || oppItdaId,
                kind,
                title: message.title,
                body: message.body,
                data: {
                  opportunityId: String(opportunityId),
                  type: opportunity.type,
                  category: opportunity.category,
                  applyLink: opportunity.applyLink || '',
                  lastDate: opportunity.lastDate,
                },
                isRead: false,
              },
            },
            { upsert: true }
          );

          const notifDoc = await Notification.findOne({
            user: user._id,
            opportunity: opportunityId,
            kind,
          })
            .select('_id')
            .lean();

          notificationDocId = notifDoc?._id || null;

          if (notifResult.upsertedCount > 0) {
            inAppCreated += 1;

            const emitted = emitNotificationToUser(String(user._id), {
              id: notificationDocId ? String(notificationDocId) : null,
              opportunityId: String(opportunityId),
              kind,
              title: message.title,
              body: message.body,
              data: {
                opportunityId: String(opportunityId),
                type: opportunity.type,
                category: opportunity.category,
                applyLink: opportunity.applyLink || '',
                lastDate: opportunity.lastDate,
              },
              createdAt: new Date().toISOString(),
            });

            if (emitted) {
              realtimeDelivered += 1;
              deliveredRealtime = true;
            }
          }

          await NotificationLog.updateOne(
            { opportunityId, userId: user._id, channel: 'in_app', kind },
            {
              $setOnInsert: {
                opportunityId,
                userId: user._id,
                itdaId: user.itda || oppItdaId,
                notificationId: notificationDocId,
                kind,
                channel: 'in_app',
                status: 'delivered',
                attempts: 1,
                provider: 'in-app',
                queuedAt: new Date(),
                sentAt: new Date(),
                deliveredAt: new Date(),
              },
            },
            { upsert: true }
          );
        }

        // Online users receive the socket event. Offline users enter one consented fallback chain.
        if (deliveredRealtime) continue;
        const channels = orderedAllowedChannels(user);
        if (!channels.length) continue;
        const sentSince = new Date(referenceDate.getTime() - 24 * 60 * 60 * 1000);
        const recentDeliveries = await NotificationLog.countDocuments({
          userId: user._id,
          channel: { $in: channels },
          status: { $in: ['sent', 'delivered'] },
          sentAt: { $gte: sentSince },
        });
        if (recentDeliveries >= 3) continue;

        const fallbackPlan = [];
        for (const channel of channels) {
          const upsertRes = await NotificationLog.updateOne(
            { opportunityId, userId: user._id, channel, kind },
            {
              $setOnInsert: {
                opportunityId,
                userId: user._id,
                itdaId: user.itda || oppItdaId,
                notificationId: notificationDocId,
                kind,
                channel,
                status: 'queued',
                attempts: 0,
                queuedAt: new Date(),
              },
            },
            { upsert: true }
          );

          if (upsertRes.upsertedCount === 0) {
            skippedDuplicates += 1;
            continue;
          }

          const logDoc = await NotificationLog.findOne({
            opportunityId,
            userId: user._id,
            channel,
            kind,
          })
            .select('_id')
            .lean();

          fallbackPlan.push({
            logId: String(logDoc._id),
            channel,
            payload: buildChannelPayload(channel, user, opportunity, message, notificationDocId || '', kind),
          });
        }
        if (fallbackPlan.length) {
          const [first, ...remaining] = fallbackPlan;
          await enqueueNotificationDelivery({
            logId: first.logId,
            opportunityId: String(opportunityId),
            userId: String(user._id),
            channel: first.channel,
            kind,
            payload: first.payload,
            fallbackPlan: [first, ...remaining],
          }, { awaitFallback, ...retryOptions });
          jobsQueued += 1;
        }
      }
    },
  });

  const summary = {
    opportunityId: String(opportunityId),
    kind,
    eligibleYouth: matchSummary.totalMatched,
    inAppCreated,
    jobsQueued,
    skippedDuplicates,
    realtimeDelivered,
  };

  emitAdminDashboardCounters(opportunity, {
    event: kind,
    ...summary,
  });

  logger.info('Opportunity notifications dispatched', summary);

  return summary;
}

// ============================================================================
// Youth Notification APIs
// ============================================================================
export async function listUserNotifications(userId, query = {}) {
  const filter = { user: userId };

  if (typeof query.isRead === 'boolean') {
    filter.isRead = query.isRead;
  }
  if (query.kind) {
    filter.kind = query.kind;
  }

  const { page, limit, skip, sort } = parseListQuery(query, {
    allowedSortFields: ['createdAt', 'readAt'],
    defaultSortField: 'createdAt',
    defaultSortOrder: 'desc',
  });

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('opportunity', 'title type category lastDate status eligibility')
      .populate('itda', 'name nameTe')
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, isRead: false }),
  ]);

  const notificationIds = items.map((item) => item._id);
  const deliveredLogs = notificationIds.length ? await NotificationLog.find({
    notificationId: { $in: notificationIds },
    status: { $in: ['sent', 'delivered', 'read'] },
  }).sort({ sentAt: -1 }).select('notificationId channel sentAt').lean() : [];
  const lastChannel = new Map();
  for (const log of deliveredLogs) {
    const key = String(log.notificationId);
    if (!lastChannel.has(key)) lastChannel.set(key, log.channel);
  }
  for (const item of items) {
    item.lastDeliveredChannel = lastChannel.get(String(item._id)) || 'in_app';
    item.eligibility = item.opportunity?.eligibility || null;
  }

  return {
    ...buildPaginatedResult({ items, total, page, limit }),
    unreadCount,
  };
}

export async function getUnreadNotificationCount(userId) {
  const unreadCount = await Notification.countDocuments({ user: userId, isRead: false });
  return { unreadCount };
}

export async function markNotificationRead(notificationId, userId) {
  const now = new Date();
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: true, readAt: now } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(404, 'Notification not found');
  }
  emitNotificationReadSync(userId, { id: String(updated._id), isRead: true, readAt: now.toISOString() });

  if (updated.opportunity) {
    await NotificationLog.updateMany(
      {
        opportunityId: updated.opportunity,
        userId,
        channel: 'in_app',
        kind: updated.kind,
      },
      { $set: { status: 'read', readAt: now } }
    );
  }

  return updated;
}

export async function markNotificationUnread(notificationId, userId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { isRead: false, readAt: null } },
    { new: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Notification not found');
  emitNotificationReadSync(userId, { id: String(updated._id), isRead: false, readAt: null });
  return updated;
}

export async function deleteUserNotification(notificationId, userId) {
  const deleted = await Notification.findOneAndDelete({ _id: notificationId, user: userId }).lean();
  if (!deleted) throw new ApiError(404, 'Notification not found');
  return { deleted: true };
}

export async function markAllNotificationsRead(userId) {
  const now = new Date();
  const unreadDocs = await Notification.find({ user: userId, isRead: false })
    .select('_id opportunity kind')
    .lean();

  if (!unreadDocs.length) {
    return { modifiedCount: 0 };
  }

  const result = await Notification.updateMany(
    { user: userId, isRead: false },
    { $set: { isRead: true, readAt: now } }
  );
  emitNotificationReadSync(userId, { all: true, isRead: true, readAt: now.toISOString() });

  const opportunityIds = unreadDocs.map((d) => d.opportunity).filter(Boolean);
  if (opportunityIds.length) {
    await NotificationLog.updateMany(
      {
        userId,
        opportunityId: { $in: opportunityIds },
        channel: 'in_app',
      },
      { $set: { status: 'read', readAt: now } }
    );
  }

  return { modifiedCount: result.modifiedCount };
}

// ============================================================================
// Admin Delivery Report & Resend Failed
// ============================================================================
export async function getOpportunityDeliveryReport(opportunityId, itdaScope = null) {
  const opportunity = await Opportunity.findById(opportunityId).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }
  assertAdminItdaAccess(opportunity, itdaScope);

  const oppObjectId = new mongoose.Types.ObjectId(String(opportunityId));

  const [report] = await NotificationLog.aggregate([
    { $match: { opportunityId: oppObjectId } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byChannel: [
          {
            $group: {
              _id: { channel: '$channel', status: '$status' },
              count: { $sum: 1 },
            },
          },
        ],
        deadLetterCount: [{ $match: { deadLettered: true } }, { $count: 'count' }],
      },
    },
  ]);

  const totals = {
    queued: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    failed: 0,
    deadLettered: report?.deadLetterCount?.[0]?.count || 0,
  };

  for (const row of report?.byStatus || []) {
    if (row._id in totals) {
      totals[row._id] = row.count;
    }
  }

  const channels = {};
  for (const row of report?.byChannel || []) {
    const ch = row._id.channel;
    const st = row._id.status;
    if (!channels[ch]) {
      channels[ch] = { queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
    }
    channels[ch][st] = row.count;
  }

  return {
    opportunityId: String(opportunity._id),
    title: opportunity.title,
    totals,
    channels,
  };
}

export async function resendFailedNotifications(
  opportunityId,
  { channel, itdaScope = null, awaitFallback = false, retryOptions = {} } = {}
) {
  const opportunity = await Opportunity.findById(opportunityId).lean();
  if (!opportunity) {
    throw new ApiError(404, 'Opportunity not found');
  }
  assertAdminItdaAccess(opportunity, itdaScope);

  const filter = {
    opportunityId,
    status: 'failed',
  };
  if (channel) {
    filter.channel = channel;
  }

  const failedLogs = await NotificationLog.find(filter)
    .populate('userId', 'mobile email deviceTokens language notificationPreferences notificationConsent notificationQuietHours')
    .lean();

  let requeuedCount = 0;

  for (const log of failedLogs) {
    if (!log.userId || log.channel === 'in_app') continue;
    if (!notificationChannelAllowed(log.channel, log.userId)) continue;

    const message = buildOpportunityNotificationMessage(opportunity, log.kind);
    const payload = buildChannelPayload(
      log.channel,
      log.userId,
      opportunity,
      message,
      log.notificationId || '',
      log.kind
    );

    await NotificationLog.findByIdAndUpdate(log._id, {
      $set: {
        status: 'queued',
        deadLettered: false,
        error: '',
        queuedAt: new Date(),
      },
    });

    await enqueueNotificationDelivery(
      {
        logId: String(log._id),
        opportunityId: String(opportunity._id),
        userId: String(log.userId._id),
        channel: log.channel,
        kind: log.kind,
        payload,
      },
      { awaitFallback, ...retryOptions }
    );
    requeuedCount += 1;
  }

  return {
    opportunityId: String(opportunity._id),
    requeuedCount,
  };
}

// ============================================================================
// Mobile Device Token Management (FCM)
// ============================================================================
export async function registerDeviceToken(userId, token) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $addToSet: { deviceTokens: token } },
    { new: true }
  )
    .select('_id deviceTokens')
    .lean();

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return {
    deviceTokenCount: user.deviceTokens.length,
  };
}

export async function removeDeviceToken(userId, token) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $pull: { deviceTokens: token } },
    { new: true }
  )
    .select('_id deviceTokens')
    .lean();

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return {
    deviceTokenCount: user.deviceTokens.length,
  };
}

// ============================================================================
// Application Status-Change Notification Hook
// ============================================================================
const STATUS_LABELS = {
  applied: { en: 'Application Submitted', te: 'దరఖాస్తు సమర్పించబడింది' },
  shortlisted: { en: 'Application Shortlisted', te: 'దరఖాస్తు షార్ట్‌లిస్ట్ చేయబడింది' },
  selected: { en: 'Congratulations! Selected', te: 'అభినందనలు! ఎంపికయ్యారు' },
  rejected: { en: 'Application Not Selected', te: 'దరఖాస్తు ఎంపిక కాలేదు' },
  withdrawn: { en: 'Application Withdrawn', te: 'దరఖాస్తు ఉపసంహరించబడింది' },
};

/**
 * Triggers in-app, real-time Socket.io, and multi-channel notifications when an application's status changes.
 */
export async function notifyApplicationStatusChange({
  user,
  opportunity,
  application,
  newStatus,
  remarks = '',
  awaitFallback = false,
}) {
  if (!user || !opportunity || !application) return null;

  const kind = `application_${newStatus}`;
  const label = STATUS_LABELS[newStatus] || {
    en: `Application ${newStatus}`,
    te: `దరఖాస్తు స్థితి: ${newStatus}`,
  };
  const titleEn = opportunity.title?.en || 'Opportunity';
  const titleTe = opportunity.title?.te || titleEn;
  const remarksSuffix = remarks ? ` Remarks: ${remarks}` : '';

  const message = {
    title: {
      en: `${label.en}: ${titleEn}`,
      te: `${label.te}: ${titleTe}`,
    },
    body: {
      en: `Your application status for "${titleEn}" is now "${newStatus}".${remarksSuffix}`,
      te: `"${titleTe}" కోసం మీ దరఖాస్తు స్థితి "${newStatus}" గా నవీకరించబడింది.${remarksSuffix}`,
    },
  };

  const prefs = user.notificationPreferences || {};
  const oppItdaId =
    opportunity.isAllItdas || opportunity.itda === 'all'
      ? null
      : opportunity.itda?._id || opportunity.itda || null;
  let notificationDocId = null;
  let deliveredRealtime = false;

  if (prefs.web !== false) {
    const notifResult = await Notification.updateOne(
      { user: user._id, opportunity: opportunity._id, kind },
      {
        $setOnInsert: {
          user: user._id,
          opportunity: opportunity._id,
          itda: user.itda || oppItdaId,
          kind,
          title: message.title,
          body: message.body,
          data: {
            applicationId: String(application._id),
            opportunityId: String(opportunity._id),
            status: newStatus,
            remarks,
          },
          isRead: false,
        },
      },
      { upsert: true }
    );

    const notifDoc = await Notification.findOne({
      user: user._id,
      opportunity: opportunity._id,
      kind,
    })
      .select('_id')
      .lean();
    notificationDocId = notifDoc?._id || null;

    await NotificationLog.updateOne(
      { opportunityId: opportunity._id, userId: user._id, channel: 'in_app', kind },
      {
        $setOnInsert: {
          opportunityId: opportunity._id,
          userId: user._id,
          itdaId: user.itda || oppItdaId,
          notificationId: notificationDocId,
          kind,
          channel: 'in_app',
          status: 'delivered',
          attempts: 1,
          provider: 'in-app',
          queuedAt: new Date(),
          sentAt: new Date(),
          deliveredAt: new Date(),
        },
      },
      { upsert: true }
    );

    if (notifResult.upsertedCount > 0) {
      deliveredRealtime = emitNotificationToUser(String(user._id), {
        id: notificationDocId ? String(notificationDocId) : null,
        applicationId: String(application._id),
        opportunityId: String(opportunity._id),
        kind,
        status: newStatus,
        title: message.title,
        body: message.body,
        createdAt: new Date().toISOString(),
      });
    }
  }

  let jobsQueued = 0;
  const fallbackPlan = [];
  for (const channel of deliveredRealtime ? [] : orderedAllowedChannels(user)) {

    const upsertRes = await NotificationLog.updateOne(
      { opportunityId: opportunity._id, userId: user._id, channel, kind },
      {
        $setOnInsert: {
          opportunityId: opportunity._id,
          userId: user._id,
          itdaId: user.itda || oppItdaId,
          notificationId: notificationDocId,
          kind,
          channel,
          status: 'queued',
          attempts: 0,
          queuedAt: new Date(),
        },
      },
      { upsert: true }
    );

    if (upsertRes.upsertedCount === 0) continue;

    const logDoc = await NotificationLog.findOne({
      opportunityId: opportunity._id,
      userId: user._id,
      channel,
      kind,
    })
      .select('_id')
      .lean();

    fallbackPlan.push({
      logId: String(logDoc._id),
      channel,
      payload: buildChannelPayload(channel, user, opportunity, message, notificationDocId || '', kind),
    });
  }
  if (fallbackPlan.length) {
    const [first, ...remaining] = fallbackPlan;
    await enqueueNotificationDelivery({
      logId: first.logId,
      opportunityId: String(opportunity._id),
      userId: String(user._id),
      channel: first.channel,
      kind,
      payload: first.payload,
      fallbackPlan: [first, ...remaining],
    }, { awaitFallback });
    jobsQueued = 1;
  }

  return { notificationId: notificationDocId ? String(notificationDocId) : null, jobsQueued };
}
