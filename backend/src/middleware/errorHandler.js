const { env } = require('../config/env');

function notFoundHandler(_req, res) {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    errors: [],
  });
}

function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  const message =
    status >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error(err.message);
  }

  res.status(status).json({
    success: false,
    message,
    errors: Array.isArray(err.errors) ? err.errors : [],
  });
}

module.exports = { notFoundHandler, errorHandler };
