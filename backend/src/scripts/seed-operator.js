const { env } = require('../config/env');
const {
  connectDatabase,
  disconnectDatabase,
  getDb,
} = require('../config/db');
const { hashPassword } = require('../modules/auth/auth.service');

async function seedOperator() {
  const email = (process.env.OPERATOR_EMAIL || '').trim().toLowerCase();
  const password = process.env.OPERATOR_PASSWORD || '';
  const name = (process.env.OPERATOR_NAME || 'Institute Operator').trim();

  if (!env.mongodbUri || !email || !password) {
    console.error(
      'Missing required env vars: MONGODB_URI, OPERATOR_EMAIL, OPERATOR_PASSWORD'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('OPERATOR_PASSWORD must be at least 8 characters');
    process.exit(1);
  }

  const db = await connectDatabase(env.mongodbUri);
  if (!db) {
    console.error('Could not connect to MongoDB');
    process.exit(1);
  }

  const now = new Date();
  const passwordHash = await hashPassword(password);

  await getDb()
    .collection('users')
    .updateOne(
      { email },
      {
        $set: {
          name,
          email,
          passwordHash,
          isActive: true,
          passwordChangedAt: now,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );

  console.log(`Provisioned operator account for ${email}`);
  await disconnectDatabase();
}

seedOperator().catch(async (err) => {
  console.error('Failed to seed operator:', err);
  await disconnectDatabase();
  process.exit(1);
});
