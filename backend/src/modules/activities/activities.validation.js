const { MANUAL_ACTIVITY_TYPES } = require('../../constants/domain');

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

module.exports = {
  validateCreateManualActivity,
  validateListActivitiesQuery,
};
