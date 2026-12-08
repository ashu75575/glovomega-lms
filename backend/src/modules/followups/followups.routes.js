const express = require('express');
const { requireAuth } = require('../../middleware/requireAuth');
const {
  validateCreateFollowUp,
  validateUpdateFollowUp,
  validateCompleteFollowUp,
  validateRescheduleFollowUp,
  validateCancelFollowUp,
  validateListFollowUpsQuery,
} = require('./followups.validation');
const {
  listFollowUps,
  getFollowUpById,
  createFollowUp,
  updateFollowUp,
  completeFollowUp,
  cancelFollowUp,
  rescheduleFollowUp,
} = require('./followups.service');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateListFollowUpsQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up query parameters',
        errors,
      });
    }

    const result = await listFollowUps(data);
    return res.status(200).json({
      success: true,
      message: 'Follow-ups fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const followUp = await getFollowUpById(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Follow-up fetched',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { data, errors } = validateCreateFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up input',
        errors,
      });
    }

    const followUp = await createFollowUp({
      ...data,
      actorId: req.operator.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Follow-up scheduled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { data, errors } = validateUpdateFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up update input',
        errors,
      });
    }

    const followUp = await updateFollowUp({
      id: req.params.id,
      updates: data,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up updated',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', async (req, res, next) => {
  try {
    const { data, errors } = validateCompleteFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up completion input',
        errors,
      });
    }

    const followUp = await completeFollowUp({
      id: req.params.id,
      outcome: data.outcome,
      completionRemarks: data.completionRemarks,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up marked as completed',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/reschedule', async (req, res, next) => {
  try {
    const { data, errors } = validateRescheduleFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up reschedule input',
        errors,
      });
    }

    const followUp = await rescheduleFollowUp({
      id: req.params.id,
      ...data,
      actorId: req.operator.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Follow-up rescheduled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/cancel', async (req, res, next) => {
  try {
    const { data, errors } = validateCancelFollowUp(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid follow-up cancellation input',
        errors,
      });
    }

    const followUp = await cancelFollowUp({
      id: req.params.id,
      reason: data.reason,
      actorId: req.operator.id,
    });

    return res.status(200).json({
      success: true,
      message: 'Follow-up cancelled',
      data: { followUp },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
