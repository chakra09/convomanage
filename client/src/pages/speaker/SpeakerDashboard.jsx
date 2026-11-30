import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth, useFetch, useNow, useToast } from '../../hooks';
import { Spinner, Empty, StatusBadge, PageHeader, Modal, Field, Badge, StatCard } from '../../components/ui';
import { fmtDateTime, sessionState, assetUrl } from '../../utils/format';

export default function SpeakerDashboard() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const now = useNow();
  const { data, loading, reload } = useFetch('/sessions/mine');
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState({ abstract: '', bio: '' });

  const respond = async (s, accept) => {
    try { await api.post(`/sessions/${s._id}/invitation`, { accept }); toast.success(accept ? 'Invitation accepted' : 'Invitation declined'); reload(); if (accept) refreshUser(); } catch (e) { toast.error(e); }
  };
  const upload = async (s, file) => {
    const fd = new FormData(); fd.append('file', file);
    try { await api.post(`/sessions/${s._id}/slides`, fd); toast.success('Slides uploaded'); reload(); } catch (e) { toast.error(e); }
  };
  const saveDetails = async (e) => {
    e.preventDefault();
    try { await api.patch(`/sessions/${edit._id}/details`, form); toast.success('Saved'); setEdit(null); reload(); refreshUser(); } catch (err) { toast.error(err); }
  };

  if (loading || !data) return <Spinner />;
  const invites = data.sessions.filter((s) => s.myStatus === 'invited');
  const mine = data.sessions.filter((s) => s.myStatus === 'accepted');
  const rated = mine.filter((s) => s.avgRating);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title="Speaker dashboard" subtitle="Your invitations, sessions, slides and feedback." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="My sessions" value={mine.length} />
        <StatCard label="Attendees reached" value={mine.reduce((a, s) => a + s.attendees, 0)} />
        <StatCard label="Average rating" value={rated.length ? `${(rated.reduce((a, s) => a + s.avgRating, 0) / rated.length).toFixed(1)} / 5` : '—'} />
      </div>

      {invites.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-bold">Pending invitations</h2>
          <div className="space-y-3">{invites.map((s) => (
            <div key={s._id} className="card flex flex-wrap items-center gap-4 border-amber-200 bg-amber-50/40 p-4">
              <div className="flex-1"><p className="font-semibold">{s.title}</p><p className="text-sm text-gray-500">{s.conference.title} · {fmtDateTime(s.startTime)}</p></div>
              <button className="btn-success btn-sm" onClick={() => respond(s, true)}>Accept</button>
              <button className="btn-ghost btn-sm text-red-600" onClick={() => respond(s, false)}>Decline</button>
            </div>
          ))}</div>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-3 font-bold">My sessions</h2>
        {mine.length === 0 ? <Empty title="No sessions yet">When an organizer invites you, the invitation appears here.</Empty> : (
          <div className="space-y-3">{mine.map((s) => {
            const st = sessionState(s, now);
            return (
              <div key={s._id} className="card p-4">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="min-w-[220px] flex-1">
                    <div className="flex items-center gap-2"><p className="font-semibold">{s.title}</p><Badge>{s.type}</Badge><StatusBadge status={st} /></div>
                    <p className="text-sm text-gray-500">{s.conference.title} · {fmtDateTime(s.startTime)}</p>
                    <p className="mt-2 text-sm text-gray-600">{s.abstract || <i>No abstract yet</i>}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">{s.slides.map((f) => <a key={f.url} href={assetUrl(f.url)} target="_blank" rel="noreferrer" className="text-brand-600 underline">📎 {f.name}</a>)}</div>
                    <p className="mt-2 text-xs text-gray-500">{s.attendees} attendee(s) · {s.avgRating ? `${s.avgRating} ★ from ${s.ratingCount} review(s)` : 'no ratings yet'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-secondary btn-sm" onClick={() => { setEdit(s); setForm({ abstract: s.abstract || '', bio: user.bio || '' }); }}>Edit details</button>
                    <label className="btn-secondary btn-sm cursor-pointer">Upload slides<input type="file" className="sr-only" accept=".pdf,.ppt,.pptx" onChange={(e) => e.target.files[0] && upload(s, e.target.files[0])} /></label>
                    {st !== 'ended' && s.conference.status === 'published' && <Link className="btn-primary btn-sm" to={`/sessions/${s._id}/live`}>Open room</Link>}
                  </div>
                </div>
              </div>
            );
          })}</div>
        )}
      </section>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Session details">
        <form onSubmit={saveDetails} className="space-y-4">
          <Field label="Abstract"><textarea className="input" rows={5} maxLength={3000} value={form.abstract} onChange={(e) => setForm({ ...form, abstract: e.target.value })} /></Field>
          <Field label="Your speaker bio"><textarea className="input" rows={3} maxLength={600} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></Field>
          <button className="btn-primary">Save</button>
        </form>
      </Modal>
    </div>
  );
}
