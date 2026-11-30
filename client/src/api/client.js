import axios from 'axios';

let accessToken = null;
let onTokenChange = () => {};
let onLogout = () => {};

export const setAccessToken = (t) => { accessToken = t; onTokenChange(t); };
export const getAccessToken = () => accessToken;
export const bindAuthHandlers = ({ tokenChanged, loggedOut }) => { onTokenChange = tokenChanged; onLogout = loggedOut; };

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api/v1` : '/api/v1', withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// Refresh the access token once when it expires, then retry the request.
let refreshing = null;
export const refreshToken = () => {
  if (!refreshing) {
    refreshing = api.post('/auth/refresh').then((r) => { setAccessToken(r.data.accessToken); return r.data; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const isAuthCall = original && /\/auth\/(login|refresh|register)/.test(original.url);
    if (error.response && error.response.status === 401 && original && !original._retry && !isAuthCall && accessToken) {
      original._retry = true;
      try {
        await refreshToken();
        return api(original);
      } catch {
        setAccessToken(null);
        onLogout();
      }
    }
    return Promise.reject(error);
  }
);

export const errorMessage = (err, fallback = 'Something went wrong') =>
  (err && err.response && err.response.data && err.response.data.message) || (err && err.message) || fallback;

/** Downloads a protected file (CSV, PDF) using the current token. */
export async function downloadFile(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

export async function openFile(url) {
  const res = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(res.data);
  window.open(href, '_blank', 'noopener');
}

export default api;
