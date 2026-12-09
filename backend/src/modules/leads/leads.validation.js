const { ObjectId } = require('mongodb');
const {
  LEAD_STATUS_LIST,
  PRIORITY_LEVELS,
  LEARNING_MODES,
} = require('../../constants/domain');
const { normalizeMobile } = require('../../utils/http');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function optionalTrimmedString(value, maxLength, field, errors) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: `Invalid ${field}` });
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > maxLength) {
    errors.push({
      field,
      message: `${field} must be ${maxLength} characters or fewer`,
    });
  }
  return trimmed;
}

function validateMobileField(rawValue, field, required, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    if (required) {
      errors.push({ field, message: 'Mobile number is required' });
    }
    return { display: null, normalized: null };
  }
  if (typeof rawValue !== 'string') {
    errors.push({ field, message: 'Enter a valid mobile number' });
    return { display: null, normalized: null };
  }
  const display = rawValue.trim();
  const normalized = normalizeMobile(display);
  if (!display) {
    if (required) {
      errors.push({ field, message: 'Mobile number is required' });
    }
    return { display: null, normalized: null };
  }
  if (normalized.length < 10 || normalized.length > 15) {
    errors.push({
      field,
      message: 'Enter a valid mobile number (10–15 digits)',
    });
  }
  return { display, normalized };
}

function parseOptionalNonNegativeNumber(rawValue, field, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return null;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    errors.push({
      field,
      message: `${field} must be a non-negative number`,
    });
    return null;
  }
  return num;
}

function validateLeadFields(input, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || input.fullName !== undefined) {
    const fullName =
      typeof input.fullName === 'string' ? input.fullName.trim() : '';
    if (!fullName) {
      errors.push({
        field: 'fullName',
        message: 'Student full name is required',
      });
    } else if (fullName.length > 120) {
      errors.push({
        field: 'fullName',
        message: 'Student full name must be 120 characters or fewer',
      });
    } else {
      data.fullName = fullName;
    }
  }

  if (!isUpdate || input.mobile !== undefined) {
    const mobile = validateMobileField(input.mobile, 'mobile', true, errors);
    if (mobile.display) {
      data.mobile = mobile.display;
      data.mobileNormalized = mobile.normalized;
    }
  }

  if (!isUpdate || input.courseId !== undefined) {
    const courseId =
      typeof input.courseId === 'string' ? input.courseId.trim() : '';
    if (!ObjectId.isValid(courseId)) {
      errors.push({
        field: 'courseId',
        message: 'Select a valid interested course',
      });
    } else {
      data.courseId = courseId;
    }
  }

  if (!isUpdate || input.sourceId !== undefined) {
    const sourceId =
      typeof input.sourceId === 'string' ? input.sourceId.trim() : '';
    if (!ObjectId.isValid(sourceId)) {
      errors.push({
        field: 'sourceId',
        message: 'Select a valid lead source',
      });
    } else {
      data.sourceId = sourceId;
    }
  }

  if (!isUpdate || input.alternateMobile !== undefined) {
    const alt = validateMobileField(
      input.alternateMobile,
      'alternateMobile',
      false,
      errors
    );
    data.alternateMobile = alt.display;
  }

  if (!isUpdate || input.email !== undefined) {
    const email = optionalTrimmedString(input.email, 160, 'email', errors);
    if (email && !EMAIL_REGEX.test(email)) {
      errors.push({ field: 'email', message: 'Enter a valid email address' });
    } else {
      data.email = email ? email.toLowerCase() : null;
    }
  }

  if (!isUpdate || input.location !== undefined) {
    data.location = optionalTrimmedString(
      input.location,
      120,
      'location',
      errors
    );
  }

  if (!isUpdate || input.educationLevel !== undefined) {
    data.educationLevel = optionalTrimmedString(
      input.educationLevel,
      120,
      'educationLevel',
      errors
    );
  }

  if (!isUpdate || input.guardianName !== undefined) {
    data.guardianName = optionalTrimmedString(
      input.guardianName,
      120,
      'guardianName',
      errors
    );
  }

  if (!isUpdate || input.guardianMobile !== undefined) {
    const guardianMob = validateMobileField(
      input.guardianMobile,
      'guardianMobile',
      false,
      errors
    );
    data.guardianMobile = guardianMob.display;
  }

  if (!isUpdate || input.learningMode !== undefined) {
    if (
      input.learningMode === undefined ||
      input.learningMode === null ||
      input.learningMode === ''
    ) {
      data.learningMode = null;
    } else {
      const mode =
        typeof input.learningMode === 'string'
          ? input.learningMode.trim().toUpperCase()
          : '';
      if (!LEARNING_MODES.includes(mode)) {
        errors.push({
          field: 'learningMode',
          message: `Learning mode must be one of: ${LEARNING_MODES.join(', ')}`,
        });
      } else {
        data.learningMode = mode;
      }
    }
  }

  if (!isUpdate || input.preferredBatch !== undefined) {
    data.preferredBatch = optionalTrimmedString(
      input.preferredBatch,
      100,
      'preferredBatch',
      errors
    );
  }

  if (!isUpdate || input.expectedBudget !== undefined) {
    data.expectedBudget = parseOptionalNonNegativeNumber(
      input.expectedBudget,
      'expectedBudget',
      errors
    );
  }

  if (!isUpdate || input.remarks !== undefined) {
    data.remarks = optionalTrimmedString(
      input.remarks,
      2000,
      'remarks',
      errors
    );
  }

  if (!isUpdate || input.priority !== undefined) {
    if (input.priority === undefined || input.priority === null || input.priority === '') {
      if (!isUpdate) data.priority = 'MEDIUM';
    } else {
      const priority =
        typeof input.priority === 'string'
          ? input.priority.trim().toUpperCase()
          : '';
      if (!PRIORITY_LEVELS.includes(priority)) {
        errors.push({
          field: 'priority',
          message: `Priority must be one of: ${PRIORITY_LEVELS.join(', ')}`,
        });
      } else {
        data.priority = priority;
      }
    }
  }

  return { data, errors };
}

function validateCreateLead(body) {
  const input = body && typeof body === 'object' ? body : {};
  const { data, errors } = validateLeadFields(input, { isUpdate: false });

  const confirmDuplicate = input.confirmDuplicate === true;
  const duplicateReason = optionalTrimmedString(
    input.duplicateReason,
    500,
    'duplicateReason',
    errors
  );

  if (confirmDuplicate && !duplicateReason) {
    errors.push({
      field: 'duplicateReason',
      message: 'Provide a reason for intentionally creating a duplicate lead',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      ...data,
      confirmDuplicate,
      duplicateReason,
    },
    errors: null,
  };
}

function validateUpdateLead(body) {
  const input = body && typeof body === 'object' ? body : {};
  if (input.status !== undefined) {
    return {
      data: null,
      errors: [
        {
          field: 'status',
          message: 'Use the lead status endpoint to change lead status',
        },
      ],
    };
  }

  const { data, errors } = validateLeadFields(input, { isUpdate: true });

  if (Object.keys(data).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one lead field to update',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data, errors: null };
}

function validateChangeLeadStatus(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const status =
    typeof input.status === 'string' ? input.status.trim().toUpperCase() : '';
  if (!LEAD_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${LEAD_STATUS_LIST.join(', ')}`,
    });
  }

  const reopenReason = optionalTrimmedString(
    input.reopenReason,
    500,
    'reopenReason',
    errors
  );
  const note = optionalTrimmedString(input.note, 500, 'note', errors);

  let admission = null;
  if (status === 'CONVERTED') {
    const admissionDateRaw = input.admissionDate;
    const admissionDate =
      typeof admissionDateRaw === 'string' && admissionDateRaw.trim()
        ? new Date(admissionDateRaw)
        : null;
    if (!admissionDate || Number.isNaN(admissionDate.getTime())) {
      errors.push({
        field: 'admissionDate',
        message: 'Admission date is required to convert a lead',
      });
    }

    const enrolledCourseName =
      typeof input.enrolledCourseName === 'string'
        ? input.enrolledCourseName.trim()
        : '';
    if (!enrolledCourseName) {
      errors.push({
        field: 'enrolledCourseName',
        message: 'Enrolled course is required to convert a lead',
      });
    } else if (enrolledCourseName.length > 160) {
      errors.push({
        field: 'enrolledCourseName',
        message: 'Enrolled course must be 160 characters or fewer',
      });
    }

    const finalFee = parseOptionalNonNegativeNumber(
      input.finalFee,
      'finalFee',
      errors
    );

    if (admissionDate && !Number.isNaN(admissionDate.getTime()) && enrolledCourseName) {
      admission = {
        admissionDate,
        enrolledCourseName,
        finalFee,
      };
    }
  }

  let loss = null;
  if (status === 'LOST') {
    const reason =
      typeof input.lossReason === 'string' ? input.lossReason.trim() : '';
    if (!reason) {
      errors.push({
        field: 'lossReason',
        message: 'Loss reason is required when marking a lead as lost',
      });
    } else if (reason.length > 500) {
      errors.push({
        field: 'lossReason',
        message: 'Loss reason must be 500 characters or fewer',
      });
    }

    const remarks = optionalTrimmedString(
      input.lossRemarks,
      1000,
      'lossRemarks',
      errors
    );

    if (reason) {
      loss = { reason, remarks };
    }
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      status,
      reopenReason,
      note,
      admission,
      loss,
    },
    errors: null,
  };
}

function parseDateQueryParam(rawValue, field, errors) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return null;
  }
  const value = rawValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    errors.push({ field, message: `Invalid ${field} date (expected YYYY-MM-DD)` });
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    errors.push({ field, message: `Invalid ${field} calendar date` });
    return null;
  }
  return value;
}

function validateListLeadsQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const errors = [];

  const search = typeof input.search === 'string' ? input.search.trim() : '';

  let status = null;
  if (typeof input.status === 'string' && input.status.trim()) {
    const upper = input.status.trim().toUpperCase();
    if (!LEAD_STATUS_LIST.includes(upper)) {
      errors.push({ field: 'status', message: 'Invalid status filter' });
    } else {
      status = upper;
    }
  }

  let priority = null;
  if (typeof input.priority === 'string' && input.priority.trim()) {
    const upper = input.priority.trim().toUpperCase();
    if (!PRIORITY_LEVELS.includes(upper)) {
      errors.push({ field: 'priority', message: 'Invalid priority filter' });
    } else {
      priority = upper;
    }
  }

  let learningMode = null;
  if (typeof input.learningMode === 'string' && input.learningMode.trim()) {
    const upper = input.learningMode.trim().toUpperCase();
    if (!LEARNING_MODES.includes(upper)) {
      errors.push({
        field: 'learningMode',
        message: 'Invalid learning mode filter',
      });
    } else {
      learningMode = upper;
    }
  }

  let courseId = null;
  if (typeof input.courseId === 'string' && input.courseId.trim()) {
    if (!ObjectId.isValid(input.courseId.trim())) {
      errors.push({ field: 'courseId', message: 'Invalid courseId filter' });
    } else {
      courseId = input.courseId.trim();
    }
  }

  let sourceId = null;
  if (typeof input.sourceId === 'string' && input.sourceId.trim()) {
    if (!ObjectId.isValid(input.sourceId.trim())) {
      errors.push({ field: 'sourceId', message: 'Invalid sourceId filter' });
    } else {
      sourceId = input.sourceId.trim();
    }
  }

  const archivedParam =
    typeof input.archived === 'string'
      ? input.archived.trim().toLowerCase()
      : null;
  let archiveScope = 'active';
  if (archivedParam === 'archived' || archivedParam === 'all') {
    archiveScope = archivedParam;
  } else if (input.includeArchived === 'true') {
    archiveScope = 'all';
  }

  const eligibleOnly = input.eligibleOnly === 'true';

  const createdFrom = parseDateQueryParam(input.createdFrom, 'createdFrom', errors);
  const createdTo = parseDateQueryParam(input.createdTo, 'createdTo', errors);
  if (createdFrom && createdTo && createdFrom > createdTo) {
    errors.push({
      field: 'createdTo',
      message: 'End date must be on or after start date',
    });
  }

  const allowedSorts = [
    'createdAt_desc',
    'createdAt_asc',
    'updatedAt_desc',
    'name_asc',
  ];
  const sort = allowedSorts.includes(input.sort)
    ? input.sort
    : 'createdAt_desc';

  const pageRaw = Number(input.page ?? 1);
  const limitRaw = Number(input.limit ?? 20);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100
      ? limitRaw
      : 20;

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      search,
      status,
      priority,
      learningMode,
      courseId,
      sourceId,
      archiveScope,
      eligibleOnly,
      createdFrom,
      createdTo,
      sort,
      page,
      limit,
    },
    errors: null,
  };
}

module.exports = {
  validateCreateLead,
  validateUpdateLead,
  validateChangeLeadStatus,
  validateListLeadsQuery,
};
