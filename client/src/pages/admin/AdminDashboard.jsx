import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth, useFetch, useToast } from '../../hooks';
import { Spinner, StatusBadge, StatCard, PageHeader, Avatar, Empty, Badge } from '../../components/ui';
import { fmtDate, fmtDateTime } from '../../utils/format';

const ROLES = ['attendee', 'speaker', 'organizer', 'admin'];

function Users() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const { data, loading, reload } = useFetch(`/admin/users${search ? `?q=${encodeURIComponent(search)}` : ''}`, [search]);
  const setRole = async (u, role) => { try { await api.patch(`/admin/users/${u._id}/role`, { role }); toast.success(`${u.name} is now ${role}`); reload(); } catch (e) { toast.error(e); } };
  const block = async (u) => { try { await api.patch(`/admin/users/${u._id}/block`, { blocked: !u.isBlocked }); reload(); } catch (e) { toast.error(e); } };
  return (
    <div>
      <form className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(q); }}><input className="input" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-secondary">Search</button></form>
      {loading || !data ? <Spinner /> : (
        <div className="card overflow-x-auto">
          <table className="w-full"><thead><tr><th className="th">User</th><th className="th">Email</th><th className="th">Role</th><th className="th">Joined</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u._id}>
                <td className="td"><div className="flex items-center gap-2"><Avatar user={u} size="h-8 w-8 text-xs" /><b>{u.name}</b></div></td>
                <td className="td text-gray-500">{u.email}</td>
                <td className="td"><label className="sr-only" htmlFor={`role-${u._id}`}>Role</label><select id={`role-${u._id}`} className="input w-32 py-1" value={u.role} disabled={u._id === me._id} onChange={(e) => setRole(u, e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></td>
                <td className="td text-gray-500">{fmtDate(u.createdAt)}</td>
                <td className="td">{u.isBlocked ? <Badge tone="red">Blocked</Badge> : u.isVerified ? <Badge tone="green">Active</Badge> : <Badge tone="yellow">Unverified</Badge>}</td>
                <td className="td text-right">{u._id !== me._id && <button className={u.isBlocked ? 'btn-success btn-sm' : 'btn-danger btn-sm'} onClick={() => block(u)}>{u.isBlocked ? 'Unblock' : 'Block'}</button>}</td>
              </tr>
            ))}</tbody></table>
        </div>
      )}
    </div>
  );
}

function RoleRequests() {
  const toast = useToast();
  const { data, loading, reload } = useFetch('/admin/users?requested=1');
  const decide = async (u, approve) => { try { await api.patch(`/admin/users/${u._id}/role-request`, { approve }); toast.success(approve ? 'Approved' : 'Declined'); reload(); } catch (e) { toast.error(e); } };
  if (loading || !data) return <Spinner />;
  if (data.users.length === 0) return <Empty title="No pending role requests" />;
  return (
    <div className="space-y-3">{data.users.map((u) => (
      <div key={u._id} className="card flex flex-wrap items-center gap-4 p-4">
        <Avatar user={u} /><div className="flex-1"><p className="font-semibold">{u.name}</p><p className="text-sm text-gray-500">{u.email} · now {u.role}, requests <b>{u.requestedRole}</b></p></div>
        <button className="btn-success btn-sm" onClick={() => decide(u, true)}>Approve</button>
        <button className="btn-ghost btn-sm text-red-600" onClick={() => decide(u, false)}>Decline</button>
      </div>
    ))}</div>
  );
}

function Conferences() {
  const toast = useToast();
  const { data, loading, reload } = useFetch('/admin/conferences');
  const remove = async (c, restore) => {
    const reason = restore ? '' : window.prompt(`Remove "${c.title}" from the platform? Reason:`);
    if (!restore && reason === null) return;
    try { await api.patch(`/admin/conferences/${c._id}/remove`, { restore, reason }); toast.success(restore ? 'Restored as draft' : 'Removed'); reload(); } catch (e) { toast.error(e); }
  };
  if (loading || !data) return <Spinner />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full"><thead><tr><th className="th">Conference</th><th className="th">Organizers</th><th className="th">Starts</th><th className="th">Status</th><th className="th" /></tr></thead>
        <tbody>{data.conferences.map((c) => (
          <tr key={c._id}>
            <td className="td font-semibold">{c.status !== 'removed' ? <Link to={`/conferences/${c._id}`} className="hover:text-brand-700">{c.title}</Link> : c.title}</td>
            <td className="td text-gray-500">{c.organizers.map((o) => o.name).join(', ')}</td>
            <td className="td text-gray-500">{fmtDate(c.startDate)}</td>
            <td className="td"><StatusBadge status={c.status} /></td>
            <td className="td text-right">{c.status === 'removed' ? <button className="btn-secondary btn-sm" onClick={() => remove(c, true)}>Restore</button> : <button className="btn-danger btn-sm" onClick={() => remove(c, false)}>Remove</button>}</td>
          </tr>
        ))}</tbody></table>
    </div>
  );
}

function Audit() {
  const { data, loading } = useFetch('/admin/audit');
  if (loading || !data) return <Spinner />;
  if (data.logs.length === 0) return <Empty title="No admin actions yet" />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full"><thead><tr><th className="th">When</th><th className="th">Admin</th><th className="th">Action</th><th className="th">Target</th><th className="th">Details</th></tr></thead>
        <tbody>{data.logs.map((l) => <tr key={l._id}><td className="td text-gray-500">{fmtDateTime(l.createdAt)}</td><td className="td">{l.actorName}</td><td className="td"><Badge tone="brand">{l.action}</Badge></td><td className="td">{l.target}</td><td className="td text-gray-500">{l.details}</td></tr>)}</tbody></table>
    </div>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('users');
  const stats = useFetch('/admin/stats');
  const tabs = [['users', 'Users'], ['requests', 'Role requests'], ['conferences', 'Conferences'], ['audit', 'Audit log']];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title="Administration" subtitle="Users, roles, content moderation and platform statistics." />
      {stats.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total users" value={stats.data.users} hint={Object.entries(stats.data.roles).map(([k, v]) => `${v} ${k}`).join(' · ')} />
          <StatCard label="Conferences" value={stats.data.conferences} hint={`${stats.data.published} published`} />
          <StatCard label="Live sessions now" value={stats.data.activeSessions} />
          <StatCard label="Blocked accounts" value={stats.data.blocked} />
        </div>
      )}
      <div className="mt-6 flex gap-2 border-b" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'tab tab-active' : 'tab'} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="mt-6">
        {tab === 'users' && <Users />}
        {tab === 'requests' && <RoleRequests />}
        {tab === 'conferences' && <Conferences />}
        {tab === 'audit' && <Audit />}
      </div>
    </div>
  );
}
