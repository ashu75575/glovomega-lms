const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');
const { LEAD_STATUS_LIST, FOLLOWUP_STATUS } = require('../constants/domain');
const { requireAuth } = require('../middleware/requireAuth');
const {
  getBusinessTimezone,
  getDayBoundsUtc,
  getDateRangeBoundsUtc,
} = require('../utils/timezone');

// --- Validation ---

const DASHBOARD_PERIODS = Object.freeze(['today', '7d', '30d', 'this_month', 'all']);

function validateDashboardQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const rawPeriod =
    typeof input.period === 'string' && input.period.trim()
      ? input.period.trim().toLowerCase()
      : '30d';

  if (!DASHBOARD_PERIODS.includes(rawPeriod)) {
    return {
      data: null,
      errors: [
        {
          field: 'period',
          message: `Period must be one of: ${DASHBOARD_PERIODS.join(', ')}`,
        },
      ],
    };
  }

  return {
    data: { period: rawPeriod },
    errors: null,
  };
}

// --- Service ---

const PERIOD_LABELS = {
  today: 'Today (Daily)',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  this_month: 'This month',
  all: 'All time',
};

function formatYmdUtc(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function resolvePeriodRange(period, now, timezone) {
  const todayBounds = getDayBoundsUtc(now, timezone);
  const todayKey = todayBounds.dateKey;
  const [y, m, d] = todayKey.split('-').map(Number);

  let fromDate = null;
  let toDate = null;

  if (period === 'today') {
    fromDate = todayKey;
    toDate = todayKey;
  } else if (period === '7d') {
    fromDate = formatYmdUtc(new Date(Date.UTC(y, m - 1, d - 6)));
    toDate = todayKey;
  } else if (period === '30d') {
    fromDate = formatYmdUtc(new Date(Date.UTC(y, m - 1, d - 29)));
    toDate = todayKey;
  } else if (period === 'this_month') {
    fromDate = `${String(y)}-${String(m).padStart(2, '0')}-01`;
    toDate = todayKey;
  }

  const bounds =
    fromDate || toDate
      ? getDateRangeBoundsUtc(fromDate, toDate, timezone)
      : { startUtc: null, endExclusiveUtc: null };

  return {
    key: period,
    label: PERIOD_LABELS[period] || 'Last 30 days',
    fromDate,
    toDate,
    startUtc: bounds.startUtc,
    endExclusiveUtc: bounds.endExclusiveUtc,
    todayBounds,
  };
}

async function getDashboardSummary({ period = '30d' } = {}) {
  const db = getDb();
  const now = new Date();
  const timezone = await getBusinessTimezone(db);
  const range = resolvePeriodRange(period, now, timezone);

  const activeLeadMatch = { isArchived: { $ne: true } };
  const periodCreatedFilter = { ...activeLeadMatch };
  const periodConvertedFilter = { ...activeLeadMatch, status: 'CONVERTED' };

  if (range.startUtc || range.endExclusiveUtc) {
    periodCreatedFilter.createdAt = {};
    periodConvertedFilter.convertedAt = {};
    if (range.startUtc) {
      periodCreatedFilter.createdAt.$gte = range.startUtc;
      periodConvertedFilter.convertedAt.$gte = range.startUtc;
    }
    if (range.endExclusiveUtc) {
      periodCreatedFilter.createdAt.$lt = range.endExclusiveUtc;
      periodConvertedFilter.convertedAt.$lt = range.endExclusiveUtc;
    }
  }

  const archivedLeadIds = await db
    .collection('leads')
    .find({ isArchived: true }, { projection: { _id: 1 } })
    .map((doc) => doc._id)
    .toArray();

  const activeFollowUpBase =
    archivedLeadIds.length > 0 ? { leadId: { $nin: archivedLeadIds } } : {};

  const [
    statusGroups,
    totalArchived,
    pendingFollowUps,
    overdueFollowUps,
    dueTodayFollowUps,
    upcomingFollowUps,
    completedFollowUps,
    attentionDocs,
    leadsInPeriod,
    admissionsInPeriod,
    sourceAgg,
    courseAgg,
    trendAgg,
    recentActivityDocs,
  ] = await Promise.all([
    db
      .collection('leads')
      .aggregate([
        { $match: activeLeadMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .toArray(),
    db.collection('leads').countDocuments({ isArchived: true }),
    db.collection('followups').countDocuments({
      ...activeFollowUpBase,
      status: FOLLOWUP_STATUS.PENDING,
    }),
    db.collection('followups').countDocuments({
      ...activeFollowUpBase,
      status: FOLLOWUP_STATUS.PENDING,
      scheduledAt: { $lt: now },
    }),
    db.collection('followups').countDocuments({
      ...activeFollowUpBase,
      status: FOLLOWUP_STATUS.PENDING,
      scheduledAt: {
        $gte: now,
        $lt: range.todayBounds.endUtc,
      },
    }),
    db.collection('followups').countDocuments({
      ...activeFollowUpBase,
      status: FOLLOWUP_STATUS.PENDING,
      scheduledAt: { $gte: range.todayBounds.endUtc },
    }),
    db.collection('followups').countDocuments({
      status: FOLLOWUP_STATUS.COMPLETED,
    }),
    db
      .collection('followups')
      .find({
        ...activeFollowUpBase,
        status: FOLLOWUP_STATUS.PENDING,
        scheduledAt: { $lt: range.todayBounds.endUtc },
      })
      .sort({ scheduledAt: 1 })
      .limit(5)
      .toArray(),
    db.collection('leads').countDocuments(periodCreatedFilter),
    db.collection('leads').countDocuments(periodConvertedFilter),
    db
      .collection('leads')
      .aggregate([
        { $match: periodCreatedFilter },
        {
          $group: {
            _id: {
              sourceId: '$source.sourceId',
              name: '$source.nameSnapshot',
            },
            totalLeads: { $sum: 1 },
            convertedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'CONVERTED'] }, 1, 0] },
            },
            lostLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'LOST'] }, 1, 0] },
            },
            interestedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'INTERESTED'] }, 1, 0] },
            },
          },
        },
        { $sort: { totalLeads: -1, '_id.name': 1 } },
      ])
      .toArray(),
    db
      .collection('leads')
      .aggregate([
        { $match: periodCreatedFilter },
        {
          $group: {
            _id: {
              courseId: '$course.courseId',
              name: '$course.nameSnapshot',
            },
            totalLeads: { $sum: 1 },
            convertedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'CONVERTED'] }, 1, 0] },
            },
          },
        },
        { $sort: { totalLeads: -1, '_id.name': 1 } },
      ])
      .toArray(),
    db
      .collection('leads')
      .aggregate([
        { $match: periodCreatedFilter },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone,
              },
            },
            totalLeads: { $sum: 1 },
            convertedLeads: {
              $sum: { $cond: [{ $eq: ['$status', 'CONVERTED'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    db
      .collection('activities')
      .find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray(),
  ]);

  const byStatus = {};
  for (const status of LEAD_STATUS_LIST) {
    byStatus[status] = 0;
  }
  for (const row of statusGroups) {
    if (row._id && Object.hasOwn(byStatus, row._id)) {
      byStatus[row._id] = row.count;
    }
  }

  const totalActive = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  const convertedCount = byStatus.CONVERTED;
  const lostCount = byStatus.LOST;
  const openCount = totalActive - convertedCount - lostCount;
  const decidedCount = convertedCount + lostCount;

  // Hydrate lead names for attention queue and recent activities
  const relatedLeadIds = [
    ...new Set([
      ...attentionDocs.map((d) => d.leadId?.toString()).filter(Boolean),
      ...recentActivityDocs.map((d) => d.leadId?.toString()).filter(Boolean),
    ]),
  ];

  const relatedLeads =
    relatedLeadIds.length > 0
      ? await db
          .collection('leads')
          .find(
            { _id: { $in: relatedLeadIds.map((id) => new ObjectId(id)) } },
            {
              projection: {
                'student.fullName': 1,
                'student.mobile': 1,
                'course.nameSnapshot': 1,
                status: 1,
              },
            }
          )
          .toArray()
      : [];
  const leadMap = new Map(relatedLeads.map((l) => [l._id.toString(), l]));

  const attentionQueue = attentionDocs.map((doc) => {
    const lead = leadMap.get(doc.leadId?.toString());
    return {
      id: doc._id.toString(),
      leadId: doc.leadId.toString(),
      leadName: lead?.student?.fullName || 'Unknown student',
      leadMobile: lead?.student?.mobile || '',
      courseName: lead?.course?.nameSnapshot || 'Unassigned course',
      scheduledAt: doc.scheduledAt.toISOString(),
      communicationMethod: doc.communicationMethod,
      purpose: doc.purpose,
      isOverdue: doc.scheduledAt < now,
    };
  });

  const recentActivities = recentActivityDocs.map((doc) => {
    const lead = leadMap.get(doc.leadId?.toString());
    return {
      id: doc._id.toString(),
      leadId: doc.leadId.toString(),
      leadName: lead?.student?.fullName || 'Unknown student',
      type: doc.type,
      description: doc.description,
      createdAt: doc.createdAt.toISOString(),
    };
  });

  const sourceBreakdown = sourceAgg.map((row) => ({
    sourceId: row._id?.sourceId ? row._id.sourceId.toString() : null,
    name: row._id?.name || 'Unknown source',
    totalLeads: row.totalLeads,
    convertedLeads: row.convertedLeads,
    lostLeads: row.lostLeads,
    interestedLeads: row.interestedLeads,
    conversionRate:
      row.totalLeads > 0
        ? Number(((row.convertedLeads / row.totalLeads) * 100).toFixed(1))
        : 0,
  }));

  const courseBreakdown = courseAgg.map((row) => ({
    courseId: row._id?.courseId ? row._id.courseId.toString() : null,
    name: row._id?.name || 'Unassigned course',
    totalLeads: row.totalLeads,
    convertedLeads: row.convertedLeads,
    conversionRate:
      row.totalLeads > 0
        ? Number(((row.convertedLeads / row.totalLeads) * 100).toFixed(1))
        : 0,
  }));

  const dailyTrend = trendAgg.map((row) => ({
    date: row._id,
    totalLeads: row.totalLeads,
    convertedLeads: row.convertedLeads,
  }));

  return {
    timezone,
    period: {
      key: range.key,
      label: range.label,
      fromDate: range.fromDate,
      toDate: range.toDate,
    },
    lifetime: {
      totalActive,
      totalArchived,
      byStatus,
      conversion: {
        convertedCount,
        lostCount,
        openCount,
        conversionRate:
          totalActive > 0
            ? Number(((convertedCount / totalActive) * 100).toFixed(1))
            : 0,
        lossRate:
          totalActive > 0
            ? Number(((lostCount / totalActive) * 100).toFixed(1))
            : 0,
        decidedConversionRate:
          decidedCount > 0
            ? Number(((convertedCount / decidedCount) * 100).toFixed(1))
            : 0,
      },
    },
    followUps: {
      pending: pendingFollowUps,
      overdue: overdueFollowUps,
      dueToday: dueTodayFollowUps,
      upcoming: upcomingFollowUps,
      completed: completedFollowUps,
      attentionQueue,
    },
    periodSummary: {
      leadsCreated: leadsInPeriod,
      admissions: admissionsInPeriod,
      sourceBreakdown,
      courseBreakdown,
      dailyTrend,
    },
    recentActivities,
  };
}

// --- Routes ---

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateDashboardQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dashboard query parameters',
        errors,
      });
    }

    const summary = await getDashboardSummary(data);
    return res.status(200).json({
      success: true,
      message: 'Dashboard summary fetched',
      data: summary,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = {
  router,
  DASHBOARD_PERIODS,
  validateDashboardQuery,
  getDashboardSummary,
};
