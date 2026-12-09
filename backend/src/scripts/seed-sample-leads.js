const { ObjectId } = require('mongodb');
const { env } = require('../config/env');
const {
  connectDatabase,
  disconnectDatabase,
} = require('../config/db');
const {
  LEAD_STATUS,
  FOLLOWUP_STATUS,
  SYSTEM_ACTIVITY_TYPES,
} = require('../constants/domain');
const { normalizeMobile } = require('../utils/http');
const { getBusinessTimezone, getDayBoundsUtc } = require('../utils/timezone');
const { ensureDefaultCatalog } = require('../modules/leads/leads.service');

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const SAMPLE_LEADS = [
  {
    key: 'aarav',
    fullName: 'Aarav Sharma',
    mobile: '+91 98765 43210',
    email: 'aarav.sharma@example.com',
    location: 'Jaipur',
    educationLevel: 'Class 12',
    guardianName: 'Rajesh Sharma',
    guardianMobile: '+91 98765 43211',
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.INTERESTED,
    priority: 'HIGH',
    learningMode: 'OFFLINE',
    preferredBatch: 'Morning Alpha',
    expectedBudget: 140000,
    remarks: 'Strong math score; asked about scholarship test.',
    daysAgo: 2,
    isArchived: false,
  },
  {
    key: 'priya',
    fullName: 'Priya Nair',
    mobile: '+91 98111 22334',
    email: 'priya.nair@example.com',
    location: 'Kochi',
    educationLevel: 'Dropper / Repeater',
    guardianName: 'Suresh Nair',
    guardianMobile: '+91 98111 22335',
    courseName: 'NEET UG Target Batch',
    sourceName: 'Walk-in Counselling',
    status: LEAD_STATUS.FOLLOW_UP,
    priority: 'MEDIUM',
    learningMode: 'OFFLINE',
    preferredBatch: 'Target A1',
    expectedBudget: 115000,
    remarks: 'Needs hostel details before confirming.',
    daysAgo: 1,
    isArchived: false,
  },
  {
    key: 'rohan',
    fullName: 'Rohan Verma',
    mobile: '+91 97654 11022',
    email: 'rohan.verma@example.com',
    location: 'Lucknow',
    educationLevel: 'Class 10',
    guardianName: 'Anil Verma',
    guardianMobile: '+91 97654 11023',
    courseName: 'Foundation Class 10',
    sourceName: 'Referral',
    status: LEAD_STATUS.NEW,
    priority: 'MEDIUM',
    learningMode: 'HYBRID',
    preferredBatch: 'Weekend Foundation',
    expectedBudget: 65000,
    remarks: 'Referred by alumni student.',
    daysAgo: 0,
    isArchived: false,
  },
  {
    key: 'meera',
    fullName: 'Meera Iyer',
    mobile: '+91 99001 44556',
    email: 'meera.iyer@example.com',
    location: 'Bengaluru',
    educationLevel: 'Class 12',
    guardianName: 'Venkat Iyer',
    guardianMobile: '+91 99001 44557',
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.CONVERTED,
    priority: 'HIGH',
    learningMode: 'OFFLINE',
    preferredBatch: 'Morning Alpha',
    expectedBudget: 145000,
    finalFee: 138000,
    remarks: 'Admitted after scholarship discount.',
    daysAgo: 5,
    convertedDaysAgo: 1,
    isArchived: false,
  },
  {
    key: 'kabir',
    fullName: 'Kabir Malhotra',
    mobile: '+91 98220 11223',
    email: 'kabir.malhotra@example.com',
    location: 'Delhi',
    educationLevel: 'Class 12',
    guardianName: 'Vikram Malhotra',
    guardianMobile: null,
    courseName: 'CUET UG Preparation',
    sourceName: 'Social Media',
    status: LEAD_STATUS.NEW,
    priority: 'HIGH',
    learningMode: 'ONLINE',
    preferredBatch: 'Evening CUET',
    expectedBudget: 42000,
    remarks: 'Clicked Instagram campaign for CUET crash course.',
    daysAgo: 0,
    isArchived: false,
  },
  {
    key: 'ananya',
    fullName: 'Ananya Deshmukh',
    mobile: '+91 98330 22334',
    email: 'ananya.d@example.com',
    location: 'Pune',
    educationLevel: 'Class 11',
    guardianName: 'Prakash Deshmukh',
    guardianMobile: '+91 98330 22335',
    courseName: 'NEET UG Target Batch',
    sourceName: 'Phone Enquiry',
    status: LEAD_STATUS.NEW,
    priority: 'LOW',
    learningMode: 'HYBRID',
    preferredBatch: null,
    expectedBudget: 100000,
    remarks: 'Called desk for fee brochure.',
    daysAgo: 0,
    isArchived: false,
  },
  {
    key: 'devansh',
    fullName: 'Devansh Kulkarni',
    mobile: '+91 98440 33445',
    email: 'devansh.k@example.com',
    location: 'Nagpur',
    educationLevel: 'Class 12',
    guardianName: null,
    guardianMobile: null,
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Phone Enquiry',
    status: LEAD_STATUS.CONTACTED,
    priority: 'MEDIUM',
    learningMode: 'ONLINE',
    preferredBatch: 'Live Evening',
    expectedBudget: 120000,
    remarks: 'Intro call completed; requested demo class link.',
    daysAgo: 3,
    isArchived: false,
  },
  {
    key: 'ishita',
    fullName: 'Ishita Banerjee',
    mobile: '+91 98550 44556',
    email: 'ishita.b@example.com',
    location: 'Kolkata',
    educationLevel: 'Class 12',
    guardianName: 'Subrata Banerjee',
    guardianMobile: '+91 98550 44557',
    courseName: 'CUET UG Preparation',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.CONTACTED,
    priority: 'HIGH',
    learningMode: 'ONLINE',
    preferredBatch: 'Morning CUET',
    expectedBudget: 40000,
    remarks: 'Interested in Commerce + General Test combo.',
    daysAgo: 4,
    isArchived: false,
  },
  {
    key: 'siddharth',
    fullName: 'Siddharth Joshi',
    mobile: '+91 98660 55667',
    email: 'siddharth.j@example.com',
    location: 'Indore',
    educationLevel: 'Class 10',
    guardianName: 'Manoj Joshi',
    guardianMobile: null,
    courseName: 'Foundation Class 10',
    sourceName: 'Walk-in Counselling',
    status: LEAD_STATUS.CONTACTED,
    priority: 'LOW',
    learningMode: 'OFFLINE',
    preferredBatch: 'Afternoon Foundation',
    expectedBudget: 60000,
    remarks: 'Visited campus with father.',
    daysAgo: 12,
    isArchived: false,
  },
  {
    key: 'tanya',
    fullName: 'Tanya Kapoor',
    mobile: '+91 98770 66778',
    email: 'tanya.kapoor@example.com',
    location: 'Chandigarh',
    educationLevel: 'Class 12',
    guardianName: 'Nitin Kapoor',
    guardianMobile: '+91 98770 66779',
    courseName: 'NEET UG Target Batch',
    sourceName: 'Referral',
    status: LEAD_STATUS.INTERESTED,
    priority: 'HIGH',
    learningMode: 'OFFLINE',
    preferredBatch: 'Target A1',
    expectedBudget: 115000,
    remarks: 'Attended Biology demo; very positive.',
    daysAgo: 6,
    isArchived: false,
  },
  {
    key: 'arjun',
    fullName: 'Arjun Reddy',
    mobile: '+91 98880 77889',
    email: 'arjun.reddy@example.com',
    location: 'Hyderabad',
    educationLevel: 'Class 12',
    guardianName: 'Srinivas Reddy',
    guardianMobile: null,
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Social Media',
    status: LEAD_STATUS.INTERESTED,
    priority: 'MEDIUM',
    learningMode: 'HYBRID',
    preferredBatch: 'Weekend Integrated',
    expectedBudget: 135000,
    remarks: 'Comparing installment plans.',
    daysAgo: 15,
    isArchived: false,
  },
  {
    key: 'sneha',
    fullName: 'Sneha Patel',
    mobile: '+91 98990 88990',
    email: 'sneha.patel@example.com',
    location: 'Ahmedabad',
    educationLevel: 'Class 12',
    guardianName: 'Kiran Patel',
    guardianMobile: '+91 98990 88991',
    courseName: 'CUET UG Preparation',
    sourceName: 'Referral',
    status: LEAD_STATUS.FOLLOW_UP,
    priority: 'HIGH',
    learningMode: 'ONLINE',
    preferredBatch: 'Evening CUET',
    expectedBudget: 42000,
    remarks: 'Waiting for board exam timetable.',
    daysAgo: 8,
    isArchived: false,
  },
  {
    key: 'vikram',
    fullName: 'Vikram Singh',
    mobile: '+91 97110 99001',
    email: 'vikram.singh@example.com',
    location: 'Patna',
    educationLevel: 'Dropper / Repeater',
    guardianName: null,
    guardianMobile: null,
    courseName: 'NEET UG Target Batch',
    sourceName: 'Phone Enquiry',
    status: LEAD_STATUS.FOLLOW_UP,
    priority: 'MEDIUM',
    learningMode: 'OFFLINE',
    preferredBatch: 'Target B1',
    expectedBudget: 110000,
    remarks: 'Requested callback after discussing with parents.',
    daysAgo: 18,
    isArchived: false,
  },
  {
    key: 'nisha',
    fullName: 'Nisha Gupta',
    mobile: '+91 97220 10101',
    email: 'nisha.gupta@example.com',
    location: 'Noida',
    educationLevel: 'Class 10',
    guardianName: 'Alok Gupta',
    guardianMobile: '+91 97220 10102',
    courseName: 'Foundation Class 10',
    sourceName: 'Walk-in Counselling',
    status: LEAD_STATUS.CONVERTED,
    priority: 'HIGH',
    learningMode: 'OFFLINE',
    preferredBatch: 'Weekend Foundation',
    expectedBudget: 65000,
    finalFee: 62000,
    remarks: 'Paid registration fee at front desk.',
    daysAgo: 14,
    convertedDaysAgo: 4,
    isArchived: false,
  },
  {
    key: 'rahul',
    fullName: 'Rahul Menon',
    mobile: '+91 97330 20202',
    email: 'rahul.menon@example.com',
    location: 'Chennai',
    educationLevel: 'Class 12',
    guardianName: 'Ramesh Menon',
    guardianMobile: null,
    courseName: 'CUET UG Preparation',
    sourceName: 'Website Enquiry',
    status: LEAD_STATUS.CONVERTED,
    priority: 'MEDIUM',
    learningMode: 'ONLINE',
    preferredBatch: 'Morning CUET',
    expectedBudget: 42000,
    finalFee: 42000,
    remarks: 'Enrolled in full CUET Humanities track.',
    daysAgo: 22,
    convertedDaysAgo: 10,
    isArchived: false,
  },
  {
    key: 'pooja',
    fullName: 'Pooja Chauhan',
    mobile: '+91 97440 30303',
    email: 'pooja.c@example.com',
    location: 'Bhopal',
    educationLevel: 'Class 12',
    guardianName: null,
    guardianMobile: null,
    courseName: 'JEE Main & Advanced Integrated',
    sourceName: 'Social Media',
    status: LEAD_STATUS.LOST,
    priority: 'LOW',
    learningMode: 'OFFLINE',
    preferredBatch: null,
    expectedBudget: 90000,
    lossReason: 'Fee budget mismatch',
    lossRemarks: 'Preferred a lower-cost local coaching option.',
    daysAgo: 25,
    lostDaysAgo: 7,
    isArchived: false,
  },
  {
    key: 'aditya',
    fullName: 'Aditya Rao',
    mobile: '+91 97550 40404',
    email: 'aditya.rao@example.com',
    location: 'Mysuru',
    educationLevel: 'Dropper / Repeater',
    guardianName: 'Mohan Rao',
    guardianMobile: null,
    courseName: 'NEET UG Target Batch',
    sourceName: 'Phone Enquiry',
    status: LEAD_STATUS.LOST,
    priority: 'MEDIUM',
    learningMode: 'ONLINE',
    preferredBatch: null,
    expectedBudget: 100000,
    lossReason: 'Joined another institute',
    lossRemarks: 'Enrolled in hometown offline batch.',
    daysAgo: 42,
    lostDaysAgo: 20,
    isArchived: false,
  },
  {
    key: 'kavya',
    fullName: 'Kavya Tiwari',
    mobile: '+91 97660 50505',
    email: 'kavya.t@example.com',
    location: 'Varanasi',
    educationLevel: 'Class 10',
    guardianName: null,
    guardianMobile: null,
    courseName: 'Foundation Class 10',
    sourceName: 'Referral',
    status: LEAD_STATUS.CONTACTED,
    priority: 'LOW',
    learningMode: 'ONLINE',
    preferredBatch: null,
    expectedBudget: 55000,
    remarks: 'Deferred enquiry to next academic session (archived).',
    daysAgo: 48,
    isArchived: true,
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
  const timezone = await getBusinessTimezone(db);
  const todayBounds = getDayBoundsUtc(now, timezone);

  const leadIds = new Map();
  let insertedLeads = 0;

  for (const item of SAMPLE_LEADS) {
    const mobileNormalized = normalizeMobile(item.mobile);
    const existing = await db
      .collection('leads')
      .findOne({ 'student.mobileNormalized': mobileNormalized });

    if (existing) {
      leadIds.set(item.key, existing._id);
      continue;
    }

    const createdAt = new Date(now.getTime() - (item.daysAgo ?? 0) * DAY_MS);
    const convertedAt =
      item.status === LEAD_STATUS.CONVERTED
        ? new Date(now.getTime() - (item.convertedDaysAgo ?? 1) * DAY_MS)
        : null;
    const lostAt =
      item.status === LEAD_STATUS.LOST
        ? new Date(now.getTime() - (item.lostDaysAgo ?? 2) * DAY_MS)
        : null;
    const archivedAt = item.isArchived
      ? new Date(createdAt.getTime() + 2 * DAY_MS)
      : null;

    const doc = {
      student: {
        fullName: item.fullName,
        mobile: item.mobile,
        mobileNormalized,
        alternateMobile: null,
        email: item.email,
        location: item.location,
        educationLevel: item.educationLevel ?? null,
        guardian: {
          name: item.guardianName ?? null,
          mobile: item.guardianMobile ?? null,
        },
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
        mode: item.learningMode ?? 'OFFLINE',
        preferredBatch: item.preferredBatch ?? null,
      },
      status: item.status,
      priority: item.priority,
      expectedBudget: item.expectedBudget ?? null,
      remarks: item.remarks ?? null,
      admission:
        item.status === LEAD_STATUS.CONVERTED
          ? {
              admissionDate: convertedAt,
              enrolledCourseName: item.courseName,
              finalFee: item.finalFee ?? null,
            }
          : null,
      loss:
        item.status === LEAD_STATUS.LOST
          ? {
              reason: item.lossReason || 'Not specified',
              remarks: item.lossRemarks ?? null,
            }
          : null,
      isArchived: Boolean(item.isArchived),
      archivedAt,
      convertedAt,
      lostAt,
      lastContactedAt:
        item.status !== LEAD_STATUS.NEW
          ? new Date(createdAt.getTime() + 3 * HOUR_MS)
          : null,
      createdAt,
      updatedAt: convertedAt || lostAt || archivedAt || createdAt,
    };

    const result = await db.collection('leads').insertOne(doc);
    const leadId = result.insertedId;
    leadIds.set(item.key, leadId);
    insertedLeads += 1;

    // Seed realistic timeline activities for each newly inserted lead
    const activities = [
      {
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_CREATED,
        description: `Lead captured for ${item.courseName} via ${item.sourceName}`,
        actorId,
        createdAt,
      },
    ];

    if (item.status !== LEAD_STATUS.NEW) {
      activities.push({
        leadId,
        type: 'CALL',
        communicationMethod: 'CALL',
        description: `Introductory call with ${item.fullName} regarding ${item.courseName}`,
        actorId,
        createdAt: new Date(createdAt.getTime() + 2 * HOUR_MS),
      });
      activities.push({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_STATUS_CHANGED,
        description: `Changed status from NEW to ${
          item.status === LEAD_STATUS.CONVERTED || item.status === LEAD_STATUS.LOST
            ? LEAD_STATUS.INTERESTED
            : item.status
        }`,
        previousValue: { status: LEAD_STATUS.NEW },
        newValue: {
          status:
            item.status === LEAD_STATUS.CONVERTED || item.status === LEAD_STATUS.LOST
              ? LEAD_STATUS.INTERESTED
              : item.status,
        },
        actorId,
        createdAt: new Date(createdAt.getTime() + 3 * HOUR_MS),
      });
    }

    if (item.status === LEAD_STATUS.INTERESTED) {
      activities.push({
        leadId,
        type: 'WHATSAPP',
        communicationMethod: 'WHATSAPP',
        description: 'Shared course brochure and batch schedule on WhatsApp',
        actorId,
        createdAt: new Date(createdAt.getTime() + 5 * HOUR_MS),
      });
    }

    if (item.status === LEAD_STATUS.CONVERTED) {
      activities.push({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_CONVERTED,
        description: `Converted lead to admission (${item.courseName})`,
        previousValue: { status: LEAD_STATUS.INTERESTED },
        newValue: {
          status: LEAD_STATUS.CONVERTED,
          enrolledCourseName: item.courseName,
          finalFee: item.finalFee ?? null,
        },
        actorId,
        createdAt: convertedAt,
      });
    }

    if (item.status === LEAD_STATUS.LOST) {
      activities.push({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_LOST,
        description: `Marked lead as lost: ${item.lossReason}`,
        previousValue: { status: LEAD_STATUS.INTERESTED },
        newValue: {
          status: LEAD_STATUS.LOST,
          reason: item.lossReason,
        },
        actorId,
        createdAt: lostAt,
      });
    }

    if (item.isArchived) {
      activities.push({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.LEAD_ARCHIVED,
        description: 'Lead archived for next academic cycle',
        actorId,
        createdAt: archivedAt,
      });
    }

    await db.collection('activities').insertMany(activities);
  }

  // Pick a timestamp inside todayBounds if possible, otherwise +2 minutes
  const remainingTodayMs = todayBounds.endUtc.getTime() - now.getTime();
  const dueTodayTime =
    remainingTodayMs > 10 * 60 * 1000
      ? new Date(now.getTime() + Math.min(2 * HOUR_MS, Math.floor(remainingTodayMs / 2)))
      : new Date(now.getTime() + 2 * 60 * 1000);

  const seedFollowUps = [
    {
      leadKey: 'aarav',
      scheduledAt: new Date(now.getTime() - 2 * HOUR_MS),
      communicationMethod: 'CALL',
      purpose: 'Confirm weekend scholarship test slot and fee structure questions',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'tanya',
      scheduledAt: new Date(now.getTime() - 26 * HOUR_MS),
      communicationMethod: 'WHATSAPP',
      purpose: 'Follow up on NEET Biology demo feedback',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'priya',
      scheduledAt: dueTodayTime,
      communicationMethod: 'WHATSAPP',
      purpose: 'Share NEET UG batch schedule and hostel brochure',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'sneha',
      scheduledAt: dueTodayTime,
      communicationMethod: 'EMAIL',
      purpose: 'Email CUET scholarship eligibility criteria',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'rohan',
      scheduledAt: new Date(now.getTime() + 2 * DAY_MS),
      communicationMethod: 'MEETING',
      purpose: 'In-person parent counselling session',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'kabir',
      scheduledAt: new Date(now.getTime() + 3 * DAY_MS),
      communicationMethod: 'CALL',
      purpose: 'Explain CUET online live + recorded test series',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'devansh',
      scheduledAt: new Date(now.getTime() + 5 * DAY_MS),
      communicationMethod: 'EMAIL',
      purpose: 'Send JEE online demo recording and syllabus PDF',
      status: FOLLOWUP_STATUS.PENDING,
    },
    {
      leadKey: 'arjun',
      scheduledAt: new Date(now.getTime() - 3 * DAY_MS),
      communicationMethod: 'CALL',
      purpose: 'Discuss JEE installment plan options',
      status: FOLLOWUP_STATUS.COMPLETED,
      completedAt: new Date(now.getTime() - 3 * DAY_MS + HOUR_MS),
      outcome: 'Shared 3-installment breakdown',
      completionRemarks: 'Parent reviewing plan this week.',
    },
    {
      leadKey: 'ishita',
      scheduledAt: new Date(now.getTime() - 2 * DAY_MS),
      communicationMethod: 'MEETING',
      purpose: 'Campus counselling visit',
      status: FOLLOWUP_STATUS.CANCELLED,
      cancelledAt: new Date(now.getTime() - 2 * DAY_MS),
      cancellationReason: 'Student requested online call instead',
    },
  ];

  let insertedFollowUps = 0;
  for (const fu of seedFollowUps) {
    const leadId = leadIds.get(fu.leadKey);
    if (!leadId) continue;

    const existingFu = await db.collection('followups').findOne({
      leadId,
      purpose: fu.purpose,
    });
    if (existingFu) continue;

    const createdAt = new Date(fu.scheduledAt.getTime() - DAY_MS);
    const doc = {
      leadId,
      scheduledAt: fu.scheduledAt,
      communicationMethod: fu.communicationMethod,
      purpose: fu.purpose,
      status: fu.status,
      completedAt: fu.completedAt ?? null,
      outcome: fu.outcome ?? null,
      completionRemarks: fu.completionRemarks ?? null,
      cancelledAt: fu.cancelledAt ?? null,
      cancellationReason: fu.cancellationReason ?? null,
      rescheduledFrom: null,
      rescheduledTo: null,
      createdAt,
      updatedAt: fu.completedAt || fu.cancelledAt || createdAt,
    };

    const inserted = await db.collection('followups').insertOne(doc);
    insertedFollowUps += 1;

    await db.collection('activities').insertOne({
      leadId,
      type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_SCHEDULED,
      communicationMethod: fu.communicationMethod,
      description: `Scheduled ${fu.communicationMethod.toLowerCase()} follow-up: ${fu.purpose}`,
      followUpId: inserted.insertedId,
      actorId,
      createdAt,
    });

    if (fu.status === FOLLOWUP_STATUS.COMPLETED) {
      await db.collection('activities').insertOne({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_COMPLETED,
        communicationMethod: fu.communicationMethod,
        description: `Completed follow-up: ${fu.outcome}`,
        followUpId: inserted.insertedId,
        actorId,
        createdAt: fu.completedAt,
      });
    } else if (fu.status === FOLLOWUP_STATUS.CANCELLED) {
      await db.collection('activities').insertOne({
        leadId,
        type: SYSTEM_ACTIVITY_TYPES.FOLLOW_UP_CANCELLED,
        communicationMethod: fu.communicationMethod,
        description: `Cancelled follow-up: ${fu.cancellationReason}`,
        followUpId: inserted.insertedId,
        actorId,
        createdAt: fu.cancelledAt,
      });
    }
  }

  console.log(
    `Seed complete: ${insertedLeads} new leads, ${insertedFollowUps} new follow-ups (total leads in DB: ${await db.collection('leads').countDocuments({})})`
  );
  await disconnectDatabase();
}

seedSampleLeads().catch(async (err) => {
  console.error('Failed to seed sample leads:', err);
  await disconnectDatabase();
  process.exit(1);
});
