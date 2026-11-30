require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const createApp = require('./app');
const connectDB = require('./config/db');
const { setIO } = require('./sockets/io');
const registerLiveHandlers = require('./sockets/live');
const reminders = require('./services/reminders');

const app = createApp();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(','), credentials: true } });
setIO(io);
registerLiveHandlers(io);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    reminders.start();
    server.listen(PORT, () => console.log(`ConvoManage API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
