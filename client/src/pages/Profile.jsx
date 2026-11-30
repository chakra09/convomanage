import { useState } from 'react';
import api from '../api/client';
import { useAuth, useToast } from '../hooks';
import { Avatar, Field, PageHeader } from '../components/ui';

const ZONES = ['Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'UTC'];

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, bio: user.bio || '', organization: user.organization || '', timeZone: user.timeZone || 'Asia/Kolkata' });
  const [avatar, setAvatar] = useState(null);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });

  const save = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (avatar) fd.append('avatar', avatar);
    try { const r = await api.patch('/users/me', fd); setUser(r.data.user); toast.success('Profile saved'); } catch (err) { toast.error(err); }
  };
  const changePw = async (e) => {
    e.preventDefault();
    try { await api.post('/users/me/password', pw); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '' }); } catch (err) { toast.error(err); }
  };
  const requestRole = async (role) => {
    try { const r = await api.post('/users/me/role-request', { role }); setUser(r.data.user); toast.success(r.data.message); } catch (err) { toast.error(err); }
  };
  const deleteAccount = async () => {
    if (!window.confirm('Delete your account and all your data? This cannot be undone.')) return;
    try { await api.delete('/users/me'); toast.success('Account deleted'); logout(); } catch (err) { toast.error(err); }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Profile & settings" subtitle={<span className="capitalize">Role: {user.role}</span>} />
      <form onSubmit={save} className="card space-y-4 p-6">
        <div className="flex items-center gap-4">
          <Avatar user={user} size="h-16 w-16 text-lg" />
          <label className="btn-secondary btn-sm cursor-pointer">Change photo<input type="file" accept=".png,.jpg,.jpeg,.webp" className="sr-only" onChange={(e) => setAvatar(e.target.files[0])} /></label>
          {avatar && <span className="text-xs text-gray-500">{avatar.name}</span>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Organization"><input className="input" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} /></Field>
        </div>
        <Field label="Bio" hint="Shown to attendees when you speak"><textarea className="input" rows={3} maxLength={600} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
        <Field label="Time zone (used in emails)">
          <select className="input" value={form.timeZone} onChange={(e) => setForm({ ...form, timeZone: e.target.value })}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select>
        </Field>
        <button className="btn-primary">Save profile</button>
      </form>

      {['attendee', 'speaker'].includes(user.role) && (
        <div className="card mt-6 p-6">
          <h2 className="font-bold">Request a role</h2>
          {user.requestedRole ? <p className="mt-2 text-sm text-amber-700">Your request for the {user.requestedRole} role is pending.</p> : (
            <div className="mt-3 flex gap-2">
              {user.role === 'attendee' && <button className="btn-secondary" onClick={() => requestRole('speaker')}>Become a speaker</button>}
              <button className="btn-secondary" onClick={() => requestRole('organizer')}>Become an organizer</button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={changePw} className="card mt-6 space-y-4 p-6">
        <h2 className="font-bold">Change password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Current password"><input className="input" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password" hint="At least 8 characters, including a number"><input className="input" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
        </div>
        <button className="btn-secondary">Update password</button>
      </form>

      <div className="card mt-6 border-red-200 p-6">
        <h2 className="font-bold text-red-700">Delete account</h2>
        <p className="mt-1 text-sm text-gray-600">Removes your profile, registrations, attendance, feedback and certificates.</p>
        <button className="btn-danger mt-3" onClick={deleteAccount}>Delete my account</button>
      </div>
    </div>
  );
}
