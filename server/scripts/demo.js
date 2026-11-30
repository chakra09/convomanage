/* One-command demo: starts a temporary in-memory MongoDB, loads demo data and runs the API.
   Run from the project root with: npm run demo   (data is reset every time it starts) */
require('dotenv').config();
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  console.log('Starting a temporary MongoDB (the first run downloads it, about 1 minute)...');
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri('convomanage');
  process.env.NODE_ENV = process.env.NODE_ENV || 'development';
  await require('./seed')();
  require('../server');
  const stop = async () => { await mongod.stop(); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((err) => {
  console.error('Demo failed to start:', err.message);
  process.exit(1);
});
