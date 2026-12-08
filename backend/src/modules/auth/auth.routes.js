const express = require('express');
const rateLimit = require('express-rate-limit');
const { env } = require('../../config/env');
const {
  requireAuth,
  getSessionCookieOptions,
  clearSessionCookie,
} = require('../../middleware/requireAuth');
const { validateLogin } = require('./auth.validation');
const { loginOperator, logoutSession } = require('./auth.service');

const router = express.Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
    errors: [],
  },
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const { data, errors } = validateLogin(req.body);
    if (errors) {
      return res.status(400).json({
        success: false,
        message: 'Invalid login input',
        errors,
      });
    }

    const result = await loginOperator(data);
    if (!result) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        errors: [],
      });
    }

    res.cookie(env.sessionCookieName, result.token, {
      ...getSessionCookieOptions(),
      expires: result.expiresAt,
    });

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      data: {
        operator: result.operator,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    await logoutSession(rawToken);
    clearSessionCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Signed out successfully',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Authenticated operator',
    data: {
      operator: req.operator,
    },
  });
});

module.exports = router;
