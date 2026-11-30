import { configureStore, createSlice } from '@reduxjs/toolkit';

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, ready: false },
  reducers: {
    setUser: (s, a) => { s.user = a.payload; s.ready = true; },
    loggedOut: (s) => { s.user = null; s.ready = true; },
  },
});

const notifSlice = createSlice({
  name: 'notifications',
  initialState: { items: [], unread: 0 },
  reducers: {
    setNotifications: (s, a) => { s.items = a.payload.notifications; s.unread = a.payload.unread; },
    pushNotification: (s, a) => { s.items.unshift(a.payload); s.unread += 1; },
    markAllRead: (s) => { s.items.forEach((n) => { n.isRead = true; }); s.unread = 0; },
    markRead: (s, a) => { const n = s.items.find((x) => x._id === a.payload); if (n && !n.isRead) { n.isRead = true; s.unread = Math.max(0, s.unread - 1); } },
  },
});

const toastSlice = createSlice({
  name: 'toasts',
  initialState: [],
  reducers: {
    addToast: { reducer: (s, a) => { s.push(a.payload); }, prepare: (message, kind = 'success') => ({ payload: { id: Math.random().toString(36).slice(2), message, kind } }) },
    removeToast: (s, a) => s.filter((t) => t.id !== a.payload),
  },
});

export const { setUser, loggedOut } = authSlice.actions;
export const { setNotifications, pushNotification, markAllRead, markRead } = notifSlice.actions;
export const { addToast, removeToast } = toastSlice.actions;

export const store = configureStore({
  reducer: { auth: authSlice.reducer, notifications: notifSlice.reducer, toasts: toastSlice.reducer },
});
