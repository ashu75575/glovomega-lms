const { ObjectId } = require('mongodb');
const { getDb, runInTransaction } = require('../../config/db');
const {
  LEAD_STATUS,
  TERMINAL_LEAD_STATUSES,
  FOLLOWUP_STATUS,
  SYSTEM_ACTIVITY_TYPES,
} = require('../../constants/domain');
const {
  createHttpError,
  parseObjectId,
  escapeRegex,
  normalizeMobile,
} = require('../../utils/http');
const {
  getBusinessTimezone,
  getDateRangeBoundsUtc,
} = require('../../utils/timezone');
const { appendActivity } = require('../activities/activities.service');

const DEFAULT_COURSES = [
  {
    name: 'JEE Main & Advanced Integrated',
    slug: 'jee-main-advanced-integrated',
    description: 'Two-year comprehensive engineering entrance preparation',
    duration: { value: 24, unit: 'MONTHS' },
    fee: { amount: 145000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'NEET UG Target Batch',
    slug: 'neet-ug-target-batch',
    description: 'Medical entrance coaching with regular test series',
    duration: { value: 12, unit: 'MONTHS' },
    fee: { amount: 115000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'Foundation Class 10',
    slug: 'foundation-class-10',
    description: 'Board + Olympiad & competitive foundation program',
    duration: { value: 12, unit: 'MONTHS' },
    fee: { amount: 65000, currency: 'INR' },
    isActive: true,
  },
  {
    name: 'CUET UG Preparation',
    slug: 'cuet-ug-preparation',
    description: 'Domain, language, and general test preparation',
    duration: { value: 6, unit: 'MONTHS' },
    fee: { amount: 42000, currency: 'INR' },
    isActive: true,
  },
];

const DEFAULT_SOURCES = [
  {
    name: 'Website Enquiry',
    slug: 'website-enquiry',
    description: 'Inbound enquiry submitted through institute website',
    isActive: true,
  },
  {
    name: 'Walk-in Counselling',
    slug: 'walk-in-counselling',
    description: 'Direct campus visit enquiry',
    isActive: true,
  },
  {
    name: 'Referral',
    slug: 'referral',
    description: 'Referred by current student or alumni',
    isActive: true,
  },
  {
    name: 'Phone Enquiry',
    slug: 'phone-enquiry',
    description: 'Direct phone call to institute desk',
    isActive: true,
  },
  {
    name: 'Social Media',
    slug: 'social-media',
    description: 'Enquiry from social media campaigns',
    isActive: true,
  },
];

async function ensureDefaultCatalog(db) {
  const now = new Date();
  const [courseCount, sourceCount] = await Promise.all([
    db.collection('courses').countDocuments({}),
    db.collection('leadsources').countDocuments({}),
  ]);

  if (courseCount === 0) {
    await db.collection('courses').insertMany(
      DEFAULT_COURSES.map((c) => ({ ...c, createdAt: now, updatedAt: now }))
    );
  }
  if (sourceCount === 0) {
    await db.collection('leadsources').insertMany(
      DEFAULT_SOURCES.map((s) => ({ ...s, createdAt: now, updatedAt: now }))
    );
  }
}

async function getLeadCatalogOptions() {
  const db = getDb();
  await ensureDefaultCatalog(db);

  const [courses, sources] = await Promise.all([
    db
      .collection('courses')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray(),
    db
      .collection('leadsources')
      .find({ isActive: true })
      .sort({ name: 1 })
      .toArray(),
  ]);

  return {
    courses: courses.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      slug: c.slug,
      fee: c.fee ?? null,
    })),
    sources: sources.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      slug: s.slug,
    })),
  };
}

function serializeLead(doc, nextFollowUp = null) {
  return {
    id: doc._id.toString(),
    student: {
      fullName: doc.student?.fullName || 'Unknown student',
      mobile: doc.student?.mobile || '',
      alternateMobile: doc.student?.alternateMobile || null,
      email: doc.student?.email || null,
      location: doc.student?.location || null,
      educationLevel: doc.student?.educationLevel || null,
      guardian: {
        name: doc.student?.guardian?.name || null,
        mobile: doc.student?.guardian?.mobile || null,
      },
    },
    course: {
      courseId: doc.course?.courseId ? doc.course.courseId.toString() : null,
      nameSnapshot: doc.course?.nameSnapshot || 'Unassigned course',
    },
    source: {
      sourceId: doc.source?.sourceId ? doc.source.sourceId.toString() : null,
      nameSnapshot: doc.source?.nameSnapshot || 'Unknown source',
    },
    learningPreference: {
      mode: doc.learningPreference?.mode || null,
      preferredBatch: doc.learningPreference?.preferredBatch || null,
    },
    expectedBudget:
      typeof doc.expectedBudget === 'number' ? doc.expectedBudget : null,
    remarks: doc.remarks || null,
    status: doc.status,
    priority: doc.priority || 'MEDIUM',
    admission: doc.admission
      ? {
          admissionDate: doc.admission.admissionDate
            ? new Date(doc.admission.admissionDate).toISOString()
            : null,
          enrolledCourseName: doc.admission.enrolledCourseName || null,
          finalFee:
            typeof doc.admission.finalFee === 'number'
              ? doc.admission.finalFee
              : null,
        }
      : null,
    loss: doc.loss
      ? {
          reason: doc.loss.reason || null,
          remarks: doc.loss.remarks || null,
        }
      : null,
    convertedAt: doc.convertedAt ? doc.convertedAt.toISOString() : null,
    lostAt: doc.lostAt ? doc.lostAt.toISOString() : null,
    lastContactedAt: doc.lastContactedAt
      ? doc.lastContactedAt.toISOString()
      : null,
    isArchived: Boolean(doc.isArchived),
    archivedAt: doc.archivedAt ? doc.archivedAt.toISOString() : null,
    isEligibleForFollowUp:
      !doc.isArchived && !TERMINAL_LEAD_STATUSES.includes(doc.status),
    nextFollowUp,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}

async function findDuplicateLeads(rawMobile, excludeLeadId = null) {
  const db = getDb();
  const normalized = normalizeMobile(rawMobile);
  if (!normalized || normalized.length < 10) {
    return [];
  }

  const filter = { 'student.mobileNormalized': normalized };
  if (excludeLeadId && ObjectId.isValid(excludeLeadId)) {
    filter._id = { $ne: new ObjectId(excludeLeadId) };
  }

  const matches = await db
    .collection('leads')
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  return matches.map((doc) => ({
    id: doc._id.toString(),
    fullName: doc.student?.fullName || 'Unknown student',
    mobile: doc.student?.mobile || '',
    courseName: doc.course?.nameSnapshot || 'Unassigned course',
    status: doc.status,
    isArchived: Boolean(doc.isArchived),
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : null,
  }));
}

async function listLeads({
  search = '',
  status = null,
  priority = null,
  learningMode = null,
  courseId = null,
  sourceId = null,
  archiveScope = 'active',
  eligibleOnly = false,
  createdFrom = null,
  createdTo = null,
  sort = 'createdAt_desc',
  page = 1,
  limit = 20,
}) {
  const db = getDb();
  const filter = {};

  if (eligibleOnly) {
    filter.isArchived = { $ne: true };
    filter.status = { $nin: TERMINAL_LEAD_STATUSES };
  } else {
    if (archiveScope === 'active') {
      filter.isArchived = { $ne: true };
    } else if (archiveScope === 'archived') {
      filter.isArchived = true;
    }
    if (status) {
      filter.status = status;
    }
  }

  if (priority) {
    filter.priority = priority;
  }
  if (learningMode) {
    filter['learningPreference.mode'] = learningMode;
  }
  if (courseId) {
    filter['course.courseId'] = parseObjectId(courseId, 'courseId');
  }
  if (sourceId) {
    filter['source.sourceId'] = parseObjectId(sourceId, 'sourceId');
  }
  if (createdFrom || createdTo) {
    const timezone = await getBusinessTimezone(db);
    const { startUtc, endExclusiveUtc } = getDateRangeBoundsUtc(
      createdFrom,
      createdTo,
      timezone
    );
    filter.createdAt = {};
    if (startUtc) filter.createdAt.$gte = startUtc;
    if (endExclusiveUtc) filter.createdAt.$lt = endExclusiveUtc;
  }

  const trimmed = typeof search === 'string' ? search.trim() : '';
  if (trimmed) {
    const safePattern = new RegExp(escapeRegex(trimmed), 'i');
    const normalized = normalizeMobile(trimmed);
    const orClauses = [
      { 'student.fullName': safePattern },
      { 'student.mobile': safePattern },
      { 'student.email': safePattern },
    ];
    if (normalized) {
      orClauses.push({
        'student.mobileNormalized': new RegExp(escapeRegex(normalized)),
      });
    }
    filter.$or = orClauses;
  }

  let sortSpec = { createdAt: -1, _id: -1 };
  if (sort === 'createdAt_asc') {
    sortSpec = { createdAt: 1, _id: 1 };
  } else if (sort === 'updatedAt_desc') {
    sortSpec = { updatedAt: -1, _id: -1 };
  } else if (sort === 'name_asc') {
    sortSpec = { 'student.fullName': 1, _id: 1 };
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    db
      .collection('leads')
      .find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .toArray(),
    db.collection('leads').countDocuments(filter),
  ]);

  const leadIds = docs.map((d) => d._id);
  const nextFollowUpMap = new Map();

  if (leadIds.length > 0) {
    const now = new Date();
    const pendingFollowUps = await db
      .collection('followups')
      .find({
        leadId: { $in: leadIds },
        status: FOLLOWUP_STATUS.PENDING,
      })
      .sort({ scheduledAt: 1 })
      .toArray();

    for (const fu of pendingFollowUps) {
      const key = fu.leadId.toString();
      if (!nextFollowUpMap.has(key)) {
        const isOverdue = fu.scheduledAt < now;
        nextFollowUpMap.set(key, {
          id: fu._id.toString(),
          scheduledAt: fu.scheduledAt.toISOString(),
          communicationMethod: fu.communicationMethod,
          purpose: fu.purpose,
          displayStatus: isOverdue ? 'OVERDUE' : 'PENDING',
          isOverdue,
        });
      }
    }
  }

  return {
    items: docs.map((doc) =>
      serializeLead(doc, nextFollowUpMap.get(doc._id.toString()) ?? null)
    ),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getLeadById(leadId) {
  const db = getDb();
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const lead = await db.collection('leads').findOne({ _id: leadObjectId });
  if (!lead) {
    throw createHttpError(404, 'Lead not found');
  }

  const now = new Date();
  const nextFollowUpDoc = await db.collection('followups').findOne(
    {
      leadId: leadObjectId,
      status: FOLLOWUP_STATUS.PENDING,
    },
    { sort: { scheduledAt: 1 } }
  );

  const nextFollowUp = nextFollowUpDoc
    ? {
        id: nextFollowUpDoc._id.toString(),
        scheduledAt: nextFollowUpDoc.scheduledAt.toISOString(),
        communicationMethod: nextFollowUpDoc.communicationMethod,
        purpose: nextFollowUpDoc.purpose,
        displayStatus:
          nextFollowUpDoc.scheduledAt < now ? 'OVERDUE' : 'PENDING',
        isOverdue: nextFollowUpDoc.scheduledAt < now,
      }
    : null;

  return serializeLead(lead, nextFollowUp);
}

async function createLead(data, actorId) {
  const db = getDb();
  await ensureDefaultCatalog(db);

  const courseObjectId = parseObjectId(data.courseId, 'courseId');
  const sourceObjectId = parseObjectId(data.sourceId, 'sourceId');

  const [course, source, duplicates] = await Promise.all([
    db.collection('courses').findOne({ _id: courseObjectId, isActive: true }),
    db
      .collection('leadsources')
      .findOne({ _id: sourceObjectId, isActive: true }),
    findDuplicateLeads(data.mobile),
  ]);

  if (!course) {
    throw createHttpError(400, 'Selected course is invalid or inactive', [
      { field: 'courseId', message: 'Select an active course' },
    ]);
  }
  if (!source) {
    throw createHttpError(400, 'Selected lead source is invalid or inactive', [
      { field: 'sourceId', message: 'Select an active lead source' },
    ]);
  }

  if (duplicates.length > 0 && !data.confirmDuplicate) {
    throw createHttpError(
      409,
      'A lead with this mobile number already exists. Confirm duplicate creation with a reason to proceed.',
      duplicates.map((d) => ({
        field: 'mobile',
        message: `Existing lead: ${d.fullName} (${d.status}${
          d.isArchived ? ', Archived' : ''
        })`,
      }))
    );
  }

  const created = await runInTransaction(async ({ db: txDb, session }) => {
    const now = new Date();
    const doc = {
      student: {
        fullName: data.fullName,
        mobile: data.mobile,
        mobileNormalized: data.mobileNormalized,
        alternateMobile: data.alternateMobile ?? null,
        email: data.email ?? null,
        location: data.location ?? null,
        educationLevel: data.educationLevel ?? null,
        guardian: {
          name: data.guardianName ?? null,
          mobile: data.guardianMobile ?? null,
        },
      },
      course: {
        courseId: course._id,
        nameSnapshot: course.name,
      },
      source: {
        sourceId: source._id,
        nameSnapshot: source.name,
      },
      learningPreference: {
        mode: data.learningMode ?? null,
        preferredBatch: data.preferredBatch ?? null,
      },
      expectedBudget: data.expectedBudget ?? null,
      remarks: data.remarks ?? null,
      status: LEAD_STATUS.NEW,
      priority: data.priority || 'MEDIUM',
      admission: null,
      loss: null,
      convertedAt: null,
      lostAt: null,
      lastContactedAt: null,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await txDb.collection('leads').insertOne(doc, { session });

    await appendActivity(
      txDb,
      {
        leadId: result.insertedId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_CREATED,
        description: `Lead created for ${course.name} (${source.name})`,
        newValue: {
          status: LEAD_STATUS.NEW,
          priority: doc.priority,
          course: course.name,
          source: source.name,
        },
        metadata: data.confirmDuplicate
          ? {
              duplicateConfirmed: true,
              duplicateReason: data.duplicateReason,
            }
          : null,
        actorId,
        createdAt: now,
      },
      session
    );

    return { ...doc, _id: result.insertedId };
  });

  return serializeLead(created);
}

async function updateLead(leadId, updates, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const updated = await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    if (existing.isArchived) {
      throw createHttpError(
        409,
        'Archived leads must be restored before editing'
      );
    }

    const setFields = {};
    const prevChanges = {};
    const nextChanges = {};

    const track = (key, prevVal, nextVal, dbPath) => {
      const normalizedPrev = prevVal ?? null;
      const normalizedNext = nextVal ?? null;
      if (normalizedPrev !== normalizedNext) {
        prevChanges[key] = normalizedPrev;
        nextChanges[key] = normalizedNext;
      }
      setFields[dbPath] = normalizedNext;
    };

    if (updates.fullName !== undefined) {
      track(
        'fullName',
        existing.student?.fullName,
        updates.fullName,
        'student.fullName'
      );
    }
    if (updates.mobile !== undefined) {
      track('mobile', existing.student?.mobile, updates.mobile, 'student.mobile');
      setFields['student.mobileNormalized'] = updates.mobileNormalized;
    }
    if (updates.alternateMobile !== undefined) {
      track(
        'alternateMobile',
        existing.student?.alternateMobile,
        updates.alternateMobile,
        'student.alternateMobile'
      );
    }
    if (updates.email !== undefined) {
      track('email', existing.student?.email, updates.email, 'student.email');
    }
    if (updates.location !== undefined) {
      track(
        'location',
        existing.student?.location,
        updates.location,
        'student.location'
      );
    }
    if (updates.educationLevel !== undefined) {
      track(
        'educationLevel',
        existing.student?.educationLevel,
        updates.educationLevel,
        'student.educationLevel'
      );
    }
    if (updates.guardianName !== undefined) {
      track(
        'guardianName',
        existing.student?.guardian?.name,
        updates.guardianName,
        'student.guardian.name'
      );
    }
    if (updates.guardianMobile !== undefined) {
      track(
        'guardianMobile',
        existing.student?.guardian?.mobile,
        updates.guardianMobile,
        'student.guardian.mobile'
      );
    }
    if (updates.learningMode !== undefined) {
      track(
        'learningMode',
        existing.learningPreference?.mode,
        updates.learningMode,
        'learningPreference.mode'
      );
    }
    if (updates.preferredBatch !== undefined) {
      track(
        'preferredBatch',
        existing.learningPreference?.preferredBatch,
        updates.preferredBatch,
        'learningPreference.preferredBatch'
      );
    }
    if (updates.expectedBudget !== undefined) {
      track(
        'expectedBudget',
        existing.expectedBudget,
        updates.expectedBudget,
        'expectedBudget'
      );
    }
    if (updates.remarks !== undefined) {
      track('remarks', existing.remarks, updates.remarks, 'remarks');
    }
    if (updates.priority !== undefined) {
      track('priority', existing.priority, updates.priority, 'priority');
    }

    if (
      updates.courseId !== undefined &&
      updates.courseId !== existing.course?.courseId?.toString()
    ) {
      const courseObjectId = parseObjectId(updates.courseId, 'courseId');
      const course = await db
        .collection('courses')
        .findOne({ _id: courseObjectId, isActive: true }, { session });
      if (!course) {
        throw createHttpError(400, 'Selected course is invalid or inactive', [
          { field: 'courseId', message: 'Select an active course' },
        ]);
      }
      prevChanges.course = existing.course?.nameSnapshot || null;
      nextChanges.course = course.name;
      setFields.course = { courseId: course._id, nameSnapshot: course.name };
    }

    if (
      updates.sourceId !== undefined &&
      updates.sourceId !== existing.source?.sourceId?.toString()
    ) {
      const sourceObjectId = parseObjectId(updates.sourceId, 'sourceId');
      const source = await db
        .collection('leadsources')
        .findOne({ _id: sourceObjectId, isActive: true }, { session });
      if (!source) {
        throw createHttpError(
          400,
          'Selected lead source is invalid or inactive',
          [{ field: 'sourceId', message: 'Select an active lead source' }]
        );
      }
      prevChanges.source = existing.source?.nameSnapshot || null;
      nextChanges.source = source.name;
      setFields.source = { sourceId: source._id, nameSnapshot: source.name };
    }

    const changedKeys = Object.keys(nextChanges);
    if (changedKeys.length === 0) {
      return existing;
    }

    const now = new Date();
    setFields.updatedAt = now;

    await db
      .collection('leads')
      .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

    const isPriorityOnly =
      changedKeys.length === 1 && changedKeys[0] === 'priority';

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: isPriorityOnly
          ? SYSTEM_ACTIVITY_TYPES.LEAD_PRIORITY_CHANGED
          : SYSTEM_ACTIVITY_TYPES.LEAD_UPDATED,
        description: isPriorityOnly
          ? `Changed priority from ${prevChanges.priority} to ${nextChanges.priority}`
          : `Updated lead details (${changedKeys.join(', ')})`,
        previousValue: prevChanges,
        newValue: nextChanges,
        actorId,
        createdAt: now,
      },
      session
    );

    return await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });
  });

  return getLeadById(updated._id.toString());
}

async function changeLeadStatus(leadId, payload, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    if (existing.isArchived) {
      throw createHttpError(
        409,
        'Archived leads must be restored before changing status'
      );
    }

    const previousStatus = existing.status;
    const nextStatus = payload.status;

    if (previousStatus === nextStatus) {
      throw createHttpError(409, `Lead is already marked ${nextStatus}`);
    }

    const wasTerminal = TERMINAL_LEAD_STATUSES.includes(previousStatus);
    if (wasTerminal && !payload.reopenReason) {
      throw createHttpError(
        400,
        'Reopening a converted or lost lead requires an explicit reason',
        [
          {
            field: 'reopenReason',
            message: 'Provide a reason for reopening this lead',
          },
        ]
      );
    }

    const now = new Date();
    const setFields = {
      status: nextStatus,
      updatedAt: now,
    };

    if (nextStatus === LEAD_STATUS.CONTACTED && !existing.lastContactedAt) {
      setFields.lastContactedAt = now;
    }

    if (wasTerminal) {
      setFields.admission = null;
      setFields.loss = null;
      setFields.convertedAt = null;
      setFields.lostAt = null;
    }

    const resolvePendingFollowUps = async (reasonText) => {
      const pending = await db
        .collection('followups')
        .find(
          {
            leadId: leadObjectId,
            status: FOLLOWUP_STATUS.PENDING,
          },
          { session }
        )
        .toArray();

      if (pending.length === 0) return 0;

      await db.collection('followups').updateMany(
        {
          leadId: leadObjectId,
          status: FOLLOWUP_STATUS.PENDING,
        },
        {
          $set: {
            status: FOLLOWUP_STATUS.CANCELLED,
            cancelledAt: now,
            cancellationReason: reasonText,
            updatedAt: now,
          },
        },
        { session }
      );

      for (const fu of pending) {
        await appendActivity(
          db,
          {
            leadId: leadObjectId,
            type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_CANCELLED,
            communicationMethod: fu.communicationMethod,
            description: `Automatically resolved pending follow-up (${reasonText})`,
            followUpId: fu._id,
            previousValue: { status: FOLLOWUP_STATUS.PENDING },
            newValue: {
              status: FOLLOWUP_STATUS.CANCELLED,
              reason: reasonText,
            },
            actorId,
            createdAt: now,
          },
          session
        );
      }
      return pending.length;
    };

    if (wasTerminal) {
      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_REOPENED,
          description: `Reopened lead from ${previousStatus} to ${nextStatus}: ${payload.reopenReason}`,
          previousValue: { status: previousStatus },
          newValue: { status: nextStatus, reason: payload.reopenReason },
          actorId,
          createdAt: now,
        },
        session
      );
    }

    if (nextStatus === LEAD_STATUS.CONVERTED) {
      setFields.admission = payload.admission;
      setFields.convertedAt = now;
      setFields.loss = null;
      setFields.lostAt = null;

      await db
        .collection('leads')
        .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

      await resolvePendingFollowUps('Lead converted to admission');

      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_CONVERTED,
          description: `Converted lead to admission (${payload.admission.enrolledCourseName})`,
          previousValue: { status: previousStatus },
          newValue: {
            status: LEAD_STATUS.CONVERTED,
            enrolledCourseName: payload.admission.enrolledCourseName,
            admissionDate: payload.admission.admissionDate.toISOString(),
            finalFee: payload.admission.finalFee,
          },
          actorId,
          createdAt: now,
        },
        session
      );
      return;
    }

    if (nextStatus === LEAD_STATUS.LOST) {
      setFields.loss = payload.loss;
      setFields.lostAt = now;
      setFields.admission = null;
      setFields.convertedAt = null;

      await db
        .collection('leads')
        .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

      await resolvePendingFollowUps(`Lead marked lost: ${payload.loss.reason}`);

      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_LOST,
          description: `Marked lead as lost: ${payload.loss.reason}`,
          previousValue: { status: previousStatus },
          newValue: {
            status: LEAD_STATUS.LOST,
            reason: payload.loss.reason,
            remarks: payload.loss.remarks,
          },
          actorId,
          createdAt: now,
        },
        session
      );
      return;
    }

    await db
      .collection('leads')
      .updateOne({ _id: leadObjectId }, { $set: setFields }, { session });

    if (!wasTerminal) {
      await appendActivity(
        db,
        {
          leadId: leadObjectId,
          type: SYSTEM_ACTIVITY_TYPES.LEAD_STATUS_CHANGED,
          description: payload.note
            ? `Changed status from ${previousStatus} to ${nextStatus} (${payload.note})`
            : `Changed status from ${previousStatus} to ${nextStatus}`,
          previousValue: { status: previousStatus },
          newValue: { status: nextStatus },
          actorId,
          createdAt: now,
        },
        session
      );
    }
  });

  return getLeadById(leadId);
}

async function archiveLead(leadId, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }
    if (existing.isArchived) {
      throw createHttpError(409, 'Lead is already archived');
    }

    const now = new Date();
    await db.collection('leads').updateOne(
      { _id: leadObjectId },
      { $set: { isArchived: true, archivedAt: now, updatedAt: now } },
      { session }
    );

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_ARCHIVED,
        description: 'Lead archived',
        previousValue: { isArchived: false },
        newValue: { isArchived: true },
        actorId,
        createdAt: now,
      },
      session
    );
  });

  return getLeadById(leadId);
}

async function restoreLead(leadId, actorId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }
    if (!existing.isArchived) {
      throw createHttpError(409, 'Lead is not archived');
    }

    const now = new Date();
    await db.collection('leads').updateOne(
      { _id: leadObjectId },
      { $set: { isArchived: false, archivedAt: null, updatedAt: now } },
      { session }
    );

    await appendActivity(
      db,
      {
        leadId: leadObjectId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_RESTORED,
        description: 'Lead restored to active enquiries',
        previousValue: { isArchived: true },
        newValue: { isArchived: false },
        actorId,
        createdAt: now,
      },
      session
    );
  });

  return getLeadById(leadId);
}

async function deleteLead(leadId) {
  const leadObjectId = parseObjectId(leadId, 'leadId');

  await runInTransaction(async ({ db, session }) => {
    const existing = await db
      .collection('leads')
      .findOne({ _id: leadObjectId }, { session });

    if (!existing) {
      throw createHttpError(404, 'Lead not found');
    }

    await Promise.all([
      db.collection('followups').deleteMany({ leadId: leadObjectId }, { session }),
      db.collection('activities').deleteMany({ leadId: leadObjectId }, { session }),
      db.collection('leads').deleteOne({ _id: leadObjectId }, { session }),
    ]);
  });
}

module.exports = {
  ensureDefaultCatalog,
  getLeadCatalogOptions,
  findDuplicateLeads,
  listLeads,
  getLeadById,
  createLead,
  updateLead,
  changeLeadStatus,
  archiveLead,
  restoreLead,
  deleteLead,
};
