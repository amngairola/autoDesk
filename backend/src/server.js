require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/database');
const { startOutboxWorker, stopOutboxWorker } = require('./events/ticket.listeners');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect before starting the durable outbox consumer.
    await connectDB();
    startOutboxWorker();

    // 3. Start HTTP Server
    const server = app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(`🚀 Support Ticket API Server running on port ${PORT}`);
      console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Health Check: http://localhost:${PORT}/api/health`);
      console.log(`===================================================`);
    });

    // Handle Unhandled Promise Rejections
    process.on('unhandledRejection', (err) => {
      console.error('UNHANDLED REJECTION! 💥 Shutting down gracefully...', err);
      server.close(() => {
        process.exit(1);
      });
    });

    // Handle Uncaught Exceptions
    process.on('uncaughtException', (err) => {
      console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...', err);
      process.exit(1);
    });

    // Handle SIGTERM
    process.on('SIGTERM', () => {
      console.log('👋 SIGTERM RECEIVED. Shutting down gracefully');
      stopOutboxWorker();
      server.close(() => {
        console.log('💥 Process terminated!');
      });
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
