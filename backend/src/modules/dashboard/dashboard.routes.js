const express = require('express');
const { requireAuth } = require('../../middleware/requireAuth');
const { validateDashboardQuery } = require('./dashboard.validation');
const { getDashboardSummary } = require('./dashboard.service');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { data, errors } = validateDashboardQuery(req.query);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid dashboard query parameters',
        errors,
      });
    }

    const summary = await getDashboardSummary(data);
    return res.status(200).json({
      success: true,
      message: 'Dashboard summary fetched',
      data: summary,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
