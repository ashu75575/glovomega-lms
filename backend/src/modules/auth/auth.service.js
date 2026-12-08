const crypto = require('crypto');
const argon2 = require('argon2');
const { env } = require('../../config/env');
const { getDb } = require('../../config/db');
const { hashSessionToken } = require('../../middleware/requireAuth');

async function hashPassword(plainPassword) {
  return argon2.hash(plainPassword, { type: argon2.argon2id });
}

async function verifyPassword(hash, plainPassword) {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

async function loginOperator({ email, password }) {
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const operator = await db.collection('users').findOne({
    email: normalizedEmail,
  });

  if (!operator || !operator.isActive || !operator.passwordHash) {
    return null;
  }

  const valid = await verifyPassword(operator.passwordHash, password);
  if (!valid) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + env.sessionTtlHours * 60 * 60 * 1000
  );

  await db.collection('sessions').insertOne({
    userId: operator._id,
    tokenHash,
    createdAt: now,
    expiresAt,
  });

  return {
    token: rawToken,
    expiresAt,
    operator: {
      id: operator._id.toString(),
      name: operator.name,
      email: operator.email,
    },
  };
}

async function logoutSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return;
  }

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  await db.collection('sessions').deleteOne({ tokenHash });
}

module.exports = {
  hashPassword,
  verifyPassword,
  loginOperator,
  logoutSession,
};
