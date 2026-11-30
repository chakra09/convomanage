const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const timeZoneLabel = () => tz();

export const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDay = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short' });
export const fmtTime = (d) => new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
export const fmtDateTime = (d) => `${fmtDate(d)}, ${fmtTime(d)}`;
export const fmtRange = (a, b) => {
  const s = new Date(a), e = new Date(b);
  return s.toDateString() === e.toDateString() ? fmtDate(s) : `${fmtDate(s)} – ${fmtDate(e)}`;
};
export const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

/** Value for <input type="datetime-local"> in the browser's time zone. */
export const toLocalInput = (d) => {
  if (!d) return '';
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
export const toDateInput = (d) => (d ? toLocalInput(d).slice(0, 10) : '');
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : '');

export const sessionState = (s, now = new Date()) => {
  if (s.status === 'cancelled') return 'cancelled';
  const start = new Date(s.startTime), end = new Date(s.endTime);
  if (now > end) return 'ended';
  if (now >= start) return 'live';
  if (start - now <= 15 * 60 * 1000) return 'soon';
  return 'upcoming';
};

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
export const assetUrl = (u) => (!u ? '' : /^https?:/.test(u) ? u : `${import.meta.env.VITE_API_URL || ''}${u}`);
