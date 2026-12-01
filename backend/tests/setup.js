const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { startOutboxWorker, stopOutboxWorker } = require('../src/events/ticket.listeners');

let mongoServer;

beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key_for_unit_and_integration_tests_123';
  process.env.JWT_EXPIRES_IN = '1d';

  // Transactions require a replica set; use one for integration tests.
  mongoServer = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    instanceOpts: [{ launchTimeout: 60000 }],
  });
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  startOutboxWorker();
});

afterEach(async () => {
  // Clear all collections between test cases for pristine isolation
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
});

afterAll(async () => {
  stopOutboxWorker();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
});
