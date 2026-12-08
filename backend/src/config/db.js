const { MongoClient } = require('mongodb');

let mongoClient = null;
let database = null;
let dbStatus = 'not_configured';

async function ensureAuthIndexes(db) {
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true });
  await db
    .collection('sessions')
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
}

async function connectDatabase(uri) {
  if (!uri) {
    dbStatus = 'not_configured';
    return null;
  }

  dbStatus = 'connecting';
  try {
    mongoClient = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    await mongoClient.connect();
    database = mongoClient.db();
    await database.command({ ping: 1 });
    await ensureAuthIndexes(database);
    dbStatus = 'connected';
    return database;
  } catch (error) {
    dbStatus = 'disconnected';
    database = null;
    console.error('MongoDB connection failed:', error.message);
    return null;
  }
}

async function disconnectDatabase() {
  if (mongoClient) {
    await mongoClient.close();
    mongoClient = null;
  }
  database = null;
  dbStatus = 'disconnected';
}

function getDb() {
  if (!database) {
    const err = new Error('Database is not connected');
    err.status = 503;
    throw err;
  }
  return database;
}

async function pingDatabase() {
  if (!database) {
    return dbStatus;
  }
  try {
    await database.command({ ping: 1 });
    dbStatus = 'connected';
  } catch {
    dbStatus = 'disconnected';
  }
  return dbStatus;
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDb,
  pingDatabase,
};
