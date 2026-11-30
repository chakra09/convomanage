import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api, { setAccessToken, errorMessage } from './api/client';
import { connectSocket } from './api/socket';
import { setUser, loggedOut, setNotifications, addToast } from './store';

export function useAuth() {
  const dispatch = useDispatch();
  const { user, ready } = useSelector((s) => s.auth);
  const startSession = useCallback(async (data) => {
    setAccessToken(data.accessToken);
    dispatch(setUser(data.user));
    try { const n = await api.get('/notifications'); dispatch(setNotifications(n.data)); } catch { /* ignore */ }
  }, [dispatch]);
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    setAccessToken(null);
    connectSocket(null);
    dispatch(loggedOut());
  }, [dispatch]);
  const refreshUser = useCallback(async () => { const r = await api.get('/auth/me'); dispatch(setUser(r.data.user)); return r.data.user; }, [dispatch]);
  return { user, ready, startSession, logout, refreshUser, setUser: (u) => dispatch(setUser(u)) };
}

/** Loads data from the API; returns { data, loading, error, reload, setData }. */
export function useFetch(url, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const load = useCallback(async () => {
    if (!url) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const r = await api.get(url); setState({ data: r.data, loading: false, error: null }); }
    catch (e) { setState({ data: null, loading: false, error: errorMessage(e) }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

export function useToast() {
  const dispatch = useDispatch();
  return {
    success: (m) => dispatch(addToast(m, 'success')),
    error: (e) => dispatch(addToast(typeof e === 'string' ? e : errorMessage(e), 'error')),
    info: (m) => dispatch(addToast(m, 'info')),
  };
}

export const useNow = (ms = 30000) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id); }, [ms]);
  return now;
};
