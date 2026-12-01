const mongoose = require('mongoose');
const OutboxEvent = require('../models/OutboxEvent');

// Must be called with the session that commits the associated business change.
const enqueueOutboxEvent = (session, type, payload) =>
  OutboxEvent.create([{ type, payload }], { session }).then(([event]) => event);

const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

module.exports = { enqueueOutboxEvent, withTransaction };
