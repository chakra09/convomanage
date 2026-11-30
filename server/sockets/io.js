// Holds the Socket.IO server so services can push events without circular imports.
let io = null;
exports.setIO = (server) => { io = server; };
exports.getIO = () => io;
exports.toUser = (userId, event, payload) => io && io.to(`user:${userId}`).emit(event, payload);
exports.toSession = (sessionId, event, payload) => io && io.to(`session:${sessionId}`).emit(event, payload);
