import { useEffect } from 'react';
import { initials, assetUrl } from '../utils/format';

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-3 py-16 text-gray-500" role="status">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
    <span className="text-sm">{label}</span>
  </div>
);

export const Empty = ({ title, children, action }) => (
  <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
    <p className="font-semibold text-gray-700">{title}</p>
    {children && <p className="mt-1 text-sm text-gray-500">{children}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

const TONES = {
  green: 'bg-emerald-100 text-emerald-700', yellow: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700',
  gray: 'bg-gray-100 text-gray-600', brand: 'bg-brand-50 text-brand-700', blue: 'bg-sky-100 text-sky-700',
};
export const Badge = ({ tone = 'gray', children }) => <span className={`badge ${TONES[tone]}`}>{children}</span>;

export const STATUS_TONE = {
  approved: 'green', accepted: 'green', published: 'green', live: 'red', pending: 'yellow', invited: 'yellow', soon: 'yellow',
  waitlisted: 'gray', draft: 'gray', upcoming: 'brand', ended: 'gray', archived: 'gray',
  rejected: 'red', cancelled: 'red', declined: 'red', removed: 'red',
};
export const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'gray'}>{status === 'live' ? '● Live' : status[0].toUpperCase() + status.slice(1)}</Badge>;

export const Avatar = ({ user, size = 'h-9 w-9 text-xs' }) =>
  user && user.avatarUrl ? (
    <img src={assetUrl(user.avatarUrl)} alt={user.name} className={`${size} rounded-full object-cover`} />
  ) : (
    <div className={`${size} flex items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700`} aria-hidden="true">{initials(user && user.name)}</div>
  );

export const StatCard = ({ label, value, hint }) => (
  <div className="card p-5">
    <p className="text-sm text-gray-500">{label}</p>
    <p className="mt-1 text-3xl font-extrabold text-gray-900">{value}</p>
    {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
  </div>
);

export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-16" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`card w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} p-6 shadow-xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, error, children, hint }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
    {hint && !error && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
  </label>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-2xl font-extrabold text-gray-900">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
);

export const ErrorBox = ({ children }) => children ? <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{children}</div> : null;
