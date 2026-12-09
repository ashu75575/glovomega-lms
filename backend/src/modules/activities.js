const express = require('express');
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');
const { MANUAL_ACTIVITY_TYPES } = require('../constants/domain');
const { requireAuth } = require('../middleware/requireAuth');
const { createHttpError, parseObjectId } = require('../utils/http');

// --- Validation ---

function validateCreateManualActivity(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const rawType = typeof input.type === 'string' ? input.type.trim().toUpperCase() : '';
  if (!MANUAL_ACTIVITY_TYPES.includes(rawType)) {
    errors.push({
      field: 'type',
      message: `Activity type must be one of: ${MANUAL_ACTIVITY_TYPES.join(', ')}`,
    });
  }

  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  if (!description) {
    errors.push({
      field: 'description',
      message: 'Activity summary or notes are required',
    });
  } else if (description.length > 2000) {
    errors.push({
      field: 'description',
      message: 'Activity description must be 2000 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      type: rawType,
      description,
    },
    errors: null,
  };
}

function validateListActivitiesQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const pageRaw = Number(input.page ?? 1);
  const limitRaw = Number(input.limit ?? 20);
  const orderRaw =
    typeof input.order === 'string' ? input.order.trim().toLowerCase() : 'desc';

  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100
      ? limitRaw
      : 20;
  const order = orderRaw === 'asc' ? 'asc' : 'desc';

  return { page, limit, order };
}

// --- Service ---

async function appendActivity(
  db,
  {
    leadId,
    type,
    description,
    communicationMethod = null,
    previousValue = null,
    newValue = null,
    followUpId = null,
    metadata = null,
    actorId,
    createdAt = new Date(),
  },
  session = null
) {
  const doc = {
    leadId: leadId instanceof ObjectId ? leadId : new ObjectId(leadId),
    type,
    description,
    ...(communicationMethod ? { communicationMethod } : {}),
    ...(previousValue !== null ? { previousValue } : {}),
    ...(newValue !== null ? { newValue } : {}),
    ...(followUpId
      ? {
          followUpId:
            followUpId instanceof ObjectId
              ? followUpId
              : new ObjectId(followUpId),
        }
      : {}),
    ...(metadata ? { metadata } : {}),
    actorId: actorId instanceof ObjectId ? actorId : new ObjectId(actorId),
    createdAt,
  };

  const options = session ? { session } : {};
  const result = await db.collection('activities').insertOne(doc, options);
  return { ...doc, _id: result.insertedId };
}

function serializeActivity(doc, actorMap) {
  const actorIdStr = doc.actorId ? doc.actorId.toString() : null;
  const actor = actorIdStr ? actorMap.get(actorIdStr) : null;

  return {
    id: doc._id.toString(),
    leadId: doc.leadId.toString(),
    type: doc.type,
    isSystemEvent: !MANUAL_ACTIVITY_TYPES.includes(doc.type),
    description: doc.description,
    communicationMethod: doc.communicationMethod ?? null,
    previousValue: doc.previousValue ?? null,
    newValue: doc.newValue ?? null,
    followUpId: doc.followUpId ? doc.followUpId.toString() : null,
    metadata: doc.metadata ?? null,
    actor: actor
      ? { id: actor._id.toString(), name: actor.name }
      : { id: actorIdStr, name: 'Operator' },
    createdAt: doc.createdAt.toISOString(),
  };
}

async function loadActorMap(db, docs) {
  const actorIds = [
    ...new Set(
      docs
        .map((doc) => doc.actorId?.toString())
        .filter((id) => typeof id === 'string' && ObjectId.isValid(id))
    ),
  ].map((id) => new ObjectId(id));

  if (actorIds.length === 0) {
    return new Map();
  }

  const users = await db
    .collection('users')
    .find({ _id: { $in: actorIds } }, { projection: { name: 1 } })
    .toArray();

  return new Map(users.map((u) => [u._id.toString(), u]));
}

async function listLeadActivities({ leadId, page, limit, order }) {
  const db = getDb();
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const lead = await db
    .collection('leads')
    .findOne({ _id: leadObjectId }, { projection: { _id: 1 } });

  if (!lead) {
    throw createHttpError(404, 'Lead not found');
  }

  const filter = { leadId: leadObjectId };
  const sortDirection = order === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const [docs, total] = await Promise.all([
    db
      .collection('activities')
      .find(filter)
      .sort({ createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .toArray(),
    db.collection('activities').countDocuments(filter),
  ]);

  const actorMap = await loadActorMap(db, docs);

  return {
    items: docs.map((doc) => serializeActivity(doc, actorMap)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function recordManualActivity({ leadId, actorId, type, description }) {
  const db = getDb();
  const leadObjectId = parseObjectId(leadId, 'leadId');

  const lead = await db
    .collection('leads')
    .findOne({ _id: leadObjectId }, { projection: { _id: 1 } });

  if (!lead) {
    throw createHttpError(404, 'Lead not found');
  }

  const communicationMethod = type === 'NOTE' ? null : type;
  const created = await appendActivity(db, {
    leadId: leadObjectId,
    type,
    description,
    communicationMethod,
    actorId,
    createdAt: new Date(),
  });

  const actorMap = await loadActorMap(db, [created]);
  return serializeActivity(created, actorMap);
}

// --- Routes ---

const router = express.Router({ mergeParams: true });

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const query = validateListActivitiesQuery(req.query);
    const result = await listLeadActivities({
      leadId: req.params.leadId,
      ...query,
    });

    return res.status(200).json({
      success: true,
      message: 'Activities fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { data, errors } = validateCreateManualActivity(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid activity input',
        errors,
      });
    }

    const activity = await recordManualActivity({
      leadId: req.params.leadId,
      actorId: req.operator.id,
      type: data.type,
      description: data.description,
    });

    return res.status(201).json({
      success: true,
      message: 'Communication activity recorded',
      data: { activity },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = {
  router,
  validateCreateManualActivity,
  validateListActivitiesQuery,
  appendActivity,
  listLeadActivities,
  recordManualActivity,
};
