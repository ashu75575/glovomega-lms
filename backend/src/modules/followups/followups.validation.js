const { ObjectId } = require('mongodb');
const { FOLLOWUP_METHODS, FOLLOWUP_VIEWS } = require('../../constants/domain');

function parseIsoDate(rawValue) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) {
    return null;
  }
  const date = new Date(rawValue);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function validateCreateFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const leadId = typeof input.leadId === 'string' ? input.leadId.trim() : '';
  if (!ObjectId.isValid(leadId)) {
    errors.push({ field: 'leadId', message: 'Select a valid student lead' });
  }

  const scheduledAt = parseIsoDate(input.scheduledAt);
  if (!scheduledAt) {
    errors.push({
      field: 'scheduledAt',
      message: 'Enter a valid scheduled date and time',
    });
  }

  const communicationMethod =
    typeof input.communicationMethod === 'string'
      ? input.communicationMethod.trim().toUpperCase()
      : '';
  if (!FOLLOWUP_METHODS.includes(communicationMethod)) {
    errors.push({
      field: 'communicationMethod',
      message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
    });
  }

  const purpose = typeof input.purpose === 'string' ? input.purpose.trim() : '';
  if (!purpose) {
    errors.push({
      field: 'purpose',
      message: 'Follow-up purpose is required',
    });
  } else if (purpose.length > 500) {
    errors.push({
      field: 'purpose',
      message: 'Purpose must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      leadId,
      scheduledAt,
      communicationMethod,
      purpose,
    },
    errors: null,
  };
}

function validateUpdateFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];
  const data = {};

  if (input.scheduledAt !== undefined) {
    const scheduledAt = parseIsoDate(input.scheduledAt);
    if (!scheduledAt) {
      errors.push({
        field: 'scheduledAt',
        message: 'Enter a valid scheduled date and time',
      });
    } else {
      data.scheduledAt = scheduledAt;
    }
  }

  if (input.communicationMethod !== undefined) {
    const method =
      typeof input.communicationMethod === 'string'
        ? input.communicationMethod.trim().toUpperCase()
        : '';
    if (!FOLLOWUP_METHODS.includes(method)) {
      errors.push({
        field: 'communicationMethod',
        message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      data.communicationMethod = method;
    }
  }

  if (input.purpose !== undefined) {
    const purpose =
      typeof input.purpose === 'string' ? input.purpose.trim() : '';
    if (!purpose) {
      errors.push({
        field: 'purpose',
        message: 'Follow-up purpose cannot be empty',
      });
    } else if (purpose.length > 500) {
      errors.push({
        field: 'purpose',
        message: 'Purpose must be 500 characters or fewer',
      });
    } else {
      data.purpose = purpose;
    }
  }

  if (Object.keys(data).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one field to update',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return { data, errors: null };
}

function validateCompleteFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const outcome = typeof input.outcome === 'string' ? input.outcome.trim() : '';
  if (!outcome) {
    errors.push({
      field: 'outcome',
      message: 'Completion outcome is required',
    });
  } else if (outcome.length > 500) {
    errors.push({
      field: 'outcome',
      message: 'Outcome must be 500 characters or fewer',
    });
  }

  const completionRemarks =
    typeof input.completionRemarks === 'string'
      ? input.completionRemarks.trim()
      : '';
  if (completionRemarks.length > 1000) {
    errors.push({
      field: 'completionRemarks',
      message: 'Completion remarks must be 1000 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      outcome,
      completionRemarks: completionRemarks || null,
    },
    errors: null,
  };
}

function validateRescheduleFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const scheduledAt = parseIsoDate(input.scheduledAt);
  if (!scheduledAt) {
    errors.push({
      field: 'scheduledAt',
      message: 'Enter a valid rescheduled date and time',
    });
  }

  let communicationMethod;
  if (input.communicationMethod !== undefined) {
    const method =
      typeof input.communicationMethod === 'string'
        ? input.communicationMethod.trim().toUpperCase()
        : '';
    if (!FOLLOWUP_METHODS.includes(method)) {
      errors.push({
        field: 'communicationMethod',
        message: `Method must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      communicationMethod = method;
    }
  }

  let purpose;
  if (input.purpose !== undefined) {
    const trimmed =
      typeof input.purpose === 'string' ? input.purpose.trim() : '';
    if (!trimmed) {
      errors.push({
        field: 'purpose',
        message: 'Purpose cannot be empty',
      });
    } else if (trimmed.length > 500) {
      errors.push({
        field: 'purpose',
        message: 'Purpose must be 500 characters or fewer',
      });
    } else {
      purpose = trimmed;
    }
  }

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) {
    errors.push({
      field: 'reason',
      message: 'Reschedule reason must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      scheduledAt,
      communicationMethod,
      purpose,
      reason: reason || null,
    },
    errors: null,
  };
}

function validateCancelFollowUp(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = [];

  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 500) {
    errors.push({
      field: 'reason',
      message: 'Cancellation reason must be 500 characters or fewer',
    });
  }

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: { reason: reason || null },
    errors: null,
  };
}

function validateListFollowUpsQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const errors = [];

  const rawView =
    typeof input.view === 'string' ? input.view.trim().toLowerCase() : 'today';
  const view = FOLLOWUP_VIEWS.includes(rawView) ? rawView : 'today';

  let method = null;
  if (typeof input.method === 'string' && input.method.trim()) {
    const upper = input.method.trim().toUpperCase();
    if (!FOLLOWUP_METHODS.includes(upper)) {
      errors.push({
        field: 'method',
        message: `Method filter must be one of: ${FOLLOWUP_METHODS.join(', ')}`,
      });
    } else {
      method = upper;
    }
  }

  let leadId = null;
  if (typeof input.leadId === 'string' && input.leadId.trim()) {
    if (!ObjectId.isValid(input.leadId.trim())) {
      errors.push({ field: 'leadId', message: 'Invalid leadId filter' });
    } else {
      leadId = input.leadId.trim();
    }
  }

  const search = typeof input.search === 'string' ? input.search.trim() : '';
  const pageRaw = Number(input.page ?? 1);
  const limitRaw = Number(input.limit ?? 20);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 100
      ? limitRaw
      : 20;

  const allowedSorts = ['scheduledAt_asc', 'scheduledAt_desc', 'updatedAt_desc'];
  const rawSort = typeof input.sort === 'string' ? input.sort.trim() : '';
  const sort = allowedSorts.includes(rawSort) ? rawSort : null;

  if (errors.length > 0) {
    return { data: null, errors };
  }

  return {
    data: {
      view,
      method,
      leadId,
      search,
      page,
      limit,
      sort,
    },
    errors: null,
  };
}

module.exports = {
  validateCreateFollowUp,
  validateUpdateFollowUp,
  validateCompleteFollowUp,
  validateRescheduleFollowUp,
  validateCancelFollowUp,
  validateListFollowUpsQuery,
};
