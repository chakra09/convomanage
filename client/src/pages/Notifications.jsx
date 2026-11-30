import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api from '../api/client';
import { setNotifications, markAllRead } from '../store';
import { PageHeader, Empty } from '../components/ui';
import { fmtDateTime } from '../utils/format';

export default function Notifications() {
  const { items, unread } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  useEffect(() => { api.get('/notifications').then((r) => dispatch(setNotifications(r.data))).catch(() => {}); }, [dispatch]);
  const readAll = async () => { await api.patch('/notifications/read-all'); dispatch(markAllRead()); };
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Notifications" subtitle={`${unread} unread`} actions={unread > 0 && <button className="btn-secondary" onClick={readAll}>Mark all as read</button>} />
      {items.length === 0 ? <Empty title="You have no notifications" /> : (
        <ul className="card divide-y">
          {items.map((n) => (
            <li key={n._id} className={`flex gap-3 px-5 py-4 ${n.isRead ? '' : 'bg-brand-50/50'}`}>
              <span aria-hidden="true">🔔</span>
              <div className="flex-1"><p className="text-sm">{n.message}</p><p className="mt-0.5 text-xs text-gray-400">{fmtDateTime(n.createdAt)}</p></div>
              {n.link && <Link to={n.link} className="text-sm font-semibold text-brand-600">Open</Link>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
