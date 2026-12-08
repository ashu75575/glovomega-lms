const { ObjectId } = require('mongodb');
const { env } = require('../config/env');
const {
  connectDatabase,
  disconnectDatabase,
  getDb,
} = require('../config/db');
const {
  LEAD_STATUS,
  FOLLOWUP_STATUS,
  SYSTEM_ACTIVITY_TYPES,
} = require('../constants/domain');
const { normalizeMobile } = require('../utils/http');
const { ensureDefaultCatalog } = require('../modules/leads/leads.service');

const SAMPLE_LEADS = [
  {
    key: 'aarav',
    fullName: 'Aarav Sharma',
    mobile: '+91 98765 43210',
    email: 'aarav.sharma@example.com',
    location: 'Jaipur',
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.INTERESTED,
    priority: 'HIGH',
    isArchived: false,
  },
  {
    key: 'priya',
    fullName: 'Priya Nair',
    mobile: '+91 98111 22334',
    email: 'priya.nair@example.com',
    location: 'Kochi',
    courseName: 'NEET UG Target Batch',
    sourceName: 'Walk-in Counselling',
    status: LEAD_STATUS.FOLLOW_UP,
    priority: 'MEDIUM',
    isArchived: false,
  },
  {
    key: 'rohan',
    fullName: 'Rohan Verma',
    mobile: '+91 97654 11022',
    email: 'rohan.verma@example.com',
    location: 'Lucknow',
    courseName: 'Foundation Class 10',
    sourceName: 'Referral',
    status: LEAD_STATUS.NEW,
    priority: 'MEDIUM',
    isArchived: false,
  },
  {
    key: 'meera',
    fullName: 'Meera Iyer',
    mobile: '+91 99001 44556',
    email: 'meera.iyer@example.com',
    location: 'Bengaluru',
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.CONVERTED,
    priority: 'HIGH',
    isArchived: false,
  },
];

async function seedSampleLeads() {
  if (!env.mongodbUri) {
    console.error('Missing MONGODB_URI in backend/.env');
    process.exit(1);
  }

  const db = await connectDatabase(env.mongodbUri);
  if (!db) {
    console.error('Could not connect to MongoDB');
    process.exit(1);
  }

  await ensureDefaultCatalog(db);
  const [courses, sources] = await Promise.all([
    db.collection('courses').find({}).toArray(),
    db.collection('leadsources').find({}).toArray(),
  ]);
  const courseByName = new Map(courses.map((c) => [c.name, c]));
  const sourceByName = new Map(sources.map((s) => [s.name, s]));

  const operator = await db.collection('users').findOne({ isActive: true });
  const actorId = operator ? operator._id : new ObjectId();
  const now = new Date();

  const leadIds = new Map();

  for (const item of SAMPLE_LEADS) {
    const mobileNormalized = normalizeMobile(item.mobile);
    const existing = await db
      .collection('leads')
      .findOne({ 'student.mobileNormalized': mobileNormalized });

    if (existing) {
      leadIds.set(item.key, existing._id);
      continue;
    }

    const doc = {
      student: {
        fullName: item.fullName,
        mobile: item.mobile,
        mobileNormalized,
        alternateMobile: null,
        email: item.email,
        location: item.location,
        educationLevel: null,
        guardian: { name: null, mobile: null },
      },
      course: {
        courseId: courseByName.get(item.courseName)?._id ?? new ObjectId(),
        nameSnapshot: item.courseName,
      },
      source: {
        sourceId: sourceByName.get(item.sourceName)?._id ?? new ObjectId(),
        nameSnapshot: item.sourceName,
      },
      learningPreference: {
        mode: 'OFFLINE',
        preferredBatch: null,
      },
      status: item.status,
      priority: item.priority,
      expectedBudget: null,
      remarks: null,
      isArchived: item.isArchived,
      archivedAt: null,
      convertedAt: item.status === LEAD_STATUS.CONVERTED ? now : null,
      lostAt: null,
      lastContactedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection('leads').insertOne(doc);
    leadIds.set(item.key, result.insertedId);

    await db.collection('activities').insertOne({
      leadId: result.insertedId,
      type: SYSTEM_ACTIVITY_TYPES.LEAD_CREATED,
      description: `Lead captured for ${item.courseName}`,
      actorId,
      createdAt: now,
    });
  }

  const existingFollowUps = await db.collection('followups').countDocuments({});
  if (existingFollowUps === 0) {
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const twoDaysLater = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const aaravId = leadIds.get('aarav');
    const priyaId = leadIds.get('priya');
    const rohanId = leadIds.get('rohan');

    const seedFollowUps = [
      {
        leadId: aaravId,
        scheduledAt: twoHoursAgo,
        communicationMethod: 'CALL',
        purpose: 'Confirm weekend scholarship test slot and fee structure questions',
        status: FOLLOWUP_STATUS.PENDING,
      },
      {
        leadId: priyaId,
        scheduledAt: twoHoursLater,
        communicationMethod: 'WHATSAPP',
        purpose: 'Share NEET UG batch schedule and hostel brochure',
        status: FOLLOWUP_STATUS.PENDING,
      },
      {
        leadId: rohanId,
        scheduledAt: twoDaysLater,
        communicationMethod: 'MEETING',
        purpose: 'In-person parent counselling session',
        status: FOLLOWUP_STATUS.PENDING,
      },
    ];

    for (const fu of seedFollowUps) {
      if (!fu.leadId) continue;
      const inserted = await db.collection('followups').insertOne({
        ...fu,
        completedAt: null,
        outcome: null,
        completionRemarks: null,
        cancelledAt: null,
        cancellationReason: null,
        rescheduledFrom: null,
        rescheduledTo: null,
        createdAt: now,
        updatedAt: now,
      });

      await db.collection('activities').insertOne({
        leadId: fu.leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_SCHEDULED,
        communicationMethod: fu.communicationMethod,
        description: `Scheduled ${fu.communicationMethod.toLowerCase()} follow-up: ${fu.purpose}`,
        followUpId: inserted.insertedId,
        actorId,
        createdAt: now,
      });
    }
  }

  console.log('Seeded sample leads and follow-ups');
  await disconnectDatabase();
}

seedSampleLeads().catch(async (err) => {
  console.error('Failed to seed sample leads:', err);
  await disconnectDatabase();
  process.exit(1);
});
