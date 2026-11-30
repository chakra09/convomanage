import { io } from 'socket.io-client';

let socket = null;

export function connectSocket(token) {
  if (socket) socket.disconnect();
  if (!token) { socket = null; return null; }
  socket = io(import.meta.env.VITE_API_URL || '/', { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}
export const getSocket = () => socket;

/** Emits with an acknowledgement and resolves with the server's reply. */
export const emitAck = (event, payload) =>
  new Promise((resolve) => {
    if (!socket) return resolve({ error: 'Not connected' });
    socket.timeout(8000).emit(event, payload, (err, res) => resolve(err ? { error: 'No response from server' } : res));
  });
