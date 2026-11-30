import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { removeToast } from '../store';

function Toast({ t }) {
  const dispatch = useDispatch();
  useEffect(() => { const id = setTimeout(() => dispatch(removeToast(t.id)), 4000); return () => clearTimeout(id); }, [t.id, dispatch]);
  const tone = t.kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : t.kind === 'info' ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800';
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${tone}`} role="status">
      <span className="flex-1">{t.message}</span>
      <button onClick={() => dispatch(removeToast(t.id))} aria-label="Dismiss" className="opacity-60 hover:opacity-100">✕</button>
    </div>
  );
}

export default function Toasts() {
  const toasts = useSelector((s) => s.toasts);
  return <div className="fixed bottom-4 right-4 z-[60] flex w-80 flex-col gap-2">{toasts.map((t) => <Toast key={t.id} t={t} />)}</div>;
}
