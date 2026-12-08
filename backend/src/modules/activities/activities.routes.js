const express = require('express');
const { requireAuth } = require('../../middleware/requireAuth');
const {
  validateCreateManualActivity,
  validateListActivitiesQuery,
} = require('./activities.validation');
const {
  listLeadActivities,
  recordManualActivity,
} = require('./activities.service');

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

module.exports = router;
