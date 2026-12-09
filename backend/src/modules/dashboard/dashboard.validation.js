const DASHBOARD_PERIODS = Object.freeze(['7d', '30d', 'this_month', 'all']);

function validateDashboardQuery(query) {
  const input = query && typeof query === 'object' ? query : {};
  const rawPeriod =
    typeof input.period === 'string' && input.period.trim()
      ? input.period.trim().toLowerCase()
      : '30d';

  if (!DASHBOARD_PERIODS.includes(rawPeriod)) {
    return {
      data: null,
      errors: [
        {
          field: 'period',
          message: `Period must be one of: ${DASHBOARD_PERIODS.join(', ')}`,
        },
      ],
    };
  }

  return {
    data: { period: rawPeriod },
    errors: null,
  };
}

module.exports = {
  DASHBOARD_PERIODS,
  validateDashboardQuery,
};
