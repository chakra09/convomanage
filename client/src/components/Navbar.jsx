import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import api from '../api/client';
import { markAllRead, markRead } from '../store';
import { Avatar } from './ui';
import { fmtDateTime } from '../utils/format';
import { useAuth } from '../hooks';

export const Logo = ({ light }) => (
  <Link to="/" className={`flex items-center gap-2 text-lg font-extrabold ${light ? 'text-white' : 'text-brand-700'}`}>
    <img src="/favicon.svg" alt="" className="h-7 w-7" /> ConvoManage
  </Link>
);

function Bell() {
  const { items, unread } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const readAll = async () => { await api.patch('/notifications/read-all'); dispatch(markAllRead()); };
  const openOne = async (n) => {
    setOpen(false);
    if (!n.isRead) { api.patch(`/notifications/${n._id}/read`); dispatch(markRead(n._id)); }
    if (n.link) navigate(n.link);
  };
  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative px-2" onClick={() => setOpen(!open)} aria-label={`Notifications, ${unread} unread`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="card absolute right-0 z-40 mt-2 w-80 overflow-hidden shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-sm font-bold">Notifications</span>
            {unread > 0 && <button className="text-xs font-semibold text-brand-600" onClick={readAll}>Mark all read</button>}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-6 text-center text-sm text-gray-500">No notifications yet</p>}
            {items.slice(0, 15).map((n) => (
              <button key={n._id} onClick={() => openOne(n)} className={`block w-full border-b border-gray-50 px-4 py-3 text-left text-sm hover:bg-gray-50 ${n.isRead ? 'text-gray-500' : 'bg-brand-50/50 text-gray-800'}`}>
                {n.message}
                <span className="mt-0.5 block text-xs text-gray-400">{fmtDateTime(n.createdAt)}</span>
              </button>
            ))}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block py-2 text-center text-xs font-semibold text-brand-600 hover:bg-gray-50">See all</Link>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const link = ({ isActive }) => `text-sm font-medium ${isActive ? 'text-brand-700' : 'text-gray-600 hover:text-gray-900'}`;
  const links = [{ to: '/', label: 'Explore', end: true }];
  if (user) links.push({ to: '/dashboard', label: 'My Dashboard' });
  if (user && ['organizer', 'admin'].includes(user.role)) links.push({ to: '/organizer', label: 'Organizer' });
  if (user && (user.role === 'speaker' || user.role === 'organizer')) links.push({ to: '/speaker', label: 'Speaker' });
  if (user && user.role === 'admin') links.push({ to: '/admin', label: 'Admin' });
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
        <Logo />
        <nav className="hidden flex-1 items-center gap-6 md:flex" aria-label="Main">
          {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={link}>{l.label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Bell />
              <div className="relative">
                <button onClick={() => setMenu(!menu)} className="flex items-center gap-2 rounded-lg p-1 hover:bg-gray-100" aria-label="Account menu">
                  <Avatar user={user} />
                </button>
                {menu && (
                  <div className="card absolute right-0 z-40 mt-2 w-56 py-1 shadow-xl" onMouseLeave={() => setMenu(false)}>
                    <div className="border-b px-4 py-2"><p className="text-sm font-semibold">{user.name}</p><p className="text-xs capitalize text-gray-500">{user.role}</p></div>
                    <div className="md:hidden">{links.map((l) => <Link key={l.to} to={l.to} onClick={() => setMenu(false)} className="block px-4 py-2 text-sm hover:bg-gray-50">{l.label}</Link>)}</div>
                    <Link to="/profile" onClick={() => setMenu(false)} className="block px-4 py-2 text-sm hover:bg-gray-50">Profile & settings</Link>
                    <button onClick={() => { setMenu(false); logout(); }} className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-gray-50">Log out</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-primary">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
