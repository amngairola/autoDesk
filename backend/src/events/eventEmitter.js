const EventEmitter = require('events');

// Simple singleton EventEmitter for decoupled ticket events
const appEventEmitter = new EventEmitter();
appEventEmitter.setMaxListeners(25);

// Handle any error event to prevent uncaught exceptions
appEventEmitter.on('error', (err) => {
  console.error('[EventEmitter Error]:', err.message);
});

module.exports = appEventEmitter;
