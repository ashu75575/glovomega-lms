const express = require('express');
const { requireAuth } = require('../../middleware/requireAuth');
const {
  validateCreateLead,
  validateUpdateLead,
  validateChangeLeadStatus,
  validateListLeadsQuery,
} = require('./leads.validation');
const {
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
} = require('./leads.service');

const router = express.Router();

router.use(requireAuth);

router.get('/options', async (_req, res, next) => {
  try {
    const options = await getLeadCatalogOptions();
    return res.status(200).json({
      success: true,
      message: 'Lead options fetched',
      data: options,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/duplicates', async (req, res, next) => {
  try {
    const mobile =
      typeof req.query.mobile === 'string' ? req.query.mobile : '';
    const excludeId =
      typeof req.query.excludeId === 'string' ? req.query.excludeId : null;
    const duplicates = await findDuplicateLeads(mobile, excludeId);

    return res.status(200).json({
      success: true,
      message: 'Duplicate check complete',
      data: { duplicates },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateListLeadsQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead query parameters',
        errors,
      });
    }

    const result = await listLeads(data);
    return res.status(200).json({
      success: true,
      message: 'Leads fetched',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { data, errors } = validateCreateLead(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead input',
        errors,
      });
    }

    const lead = await createLead(data, req.operator.id);
    return res.status(201).json({
      success: true,
      message: 'Lead created',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const lead = await getLeadById(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Lead fetched',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { data, errors } = validateUpdateLead(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid lead update input',
        errors,
      });
    }

    const lead = await updateLead(req.params.id, data, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead updated',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { data, errors } = validateChangeLeadStatus(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status transition input',
        errors,
      });
    }

    const lead = await changeLeadStatus(req.params.id, data, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead status updated',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/archive', async (req, res, next) => {
  try {
    const lead = await archiveLead(req.params.id, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead archived',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/restore', async (req, res, next) => {
  try {
    const lead = await restoreLead(req.params.id, req.operator.id);
    return res.status(200).json({
      success: true,
      message: 'Lead restored',
      data: { lead },
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await deleteLead(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Lead deleted permanently',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
