import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { downloadFile } from '../../api/client';
import { useFetch, useToast } from '../../hooks';
import { Spinner, ErrorBox, StatusBadge, Badge, Modal, Field, StatCard, Empty } from '../../components/ui';
import { fmtRange, fmtDay, fmtTime, toLocalInput, fromLocalInput, fmtDateTime, assetUrl } from '../../utils/format';

const SESSION_EMPTY = { title: '', abstract: '', type: 'talk', startTime: '', endTime: '', externalMeetingUrl: '', recordingUrl: '' };

function SessionModal({ conf, session, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(session ? { ...SESSION_EMPTY, ...session, startTime: toLocalInput(session.startTime), endTime: toLocalInput(session.endTime) } : { ...SESSION_EMPTY, startTime: toLocalInput(conf.startDate).slice(0, 11) + '10:00', endTime: toLocalInput(conf.startDate).slice(0, 11) + '11:00' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    const body = { title: f.title, abstract: f.abstract, type: f.type, startTime: fromLocalInput(f.startTime), endTime: fromLocalInput(f.endTime), externalMeetingUrl: f.externalMeetingUrl, recordingUrl: f.recordingUrl };
    try {
      if (session) await api.patch(`/sessions/${session._id}`, body); else await api.post(`/conferences/${conf._id}/sessions`, body);
      toast.success(session ? 'Session updated' : 'Session added'); onSaved();
    } catch (err) { toast.error(err); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="Title"><input className="input" required minLength={3} value={f.title} onChange={set('title')} /></Field>
      <Field label="Abstract"><textarea className="input" rows={3} value={f.abstract} onChange={set('abstract')} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Type"><select className="input" value={f.type} onChange={set('type')}>{['talk', 'keynote', 'panel', 'workshop'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Starts"><input className="input" type="datetime-local" required value={f.startTime} onChange={set('startTime')} /></Field>
        <Field label="Ends"><input className="input" type="datetime-local" required value={f.endTime} onChange={set('endTime')} /></Field>
      </div>
      <Field label="External meeting link (optional)" hint="Leave empty to use the built-in Jitsi room"><input className="input" type="url" placeholder="https://" value={f.externalMeetingUrl} onChange={set('externalMeetingUrl')} /></Field>
      {session && <Field label="Recording link (after the session)"><input className="input" type="url" placeholder="https://" value={f.recordingUrl} onChange={set('recordingUrl')} /></Field>}
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{session ? 'Save session' : 'Add session'}</button><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button></div>
    </form>
  );
}

function AgendaTab({ conf, sessions, reload }) {
  const toast = useToast();
  const [edit, setEdit] = useState(null); // null | 'new' | session
  const [invite, setInvite] = useState(null);
  const [email, setEmail] = useState('');
  const doInvite = async (e) => {
    e.preventDefault();
    try { await api.post(`/sessions/${invite._id}/speakers`, { email }); toast.success('Invitation sent'); setEmail(''); setInvite(null); reload(); } catch (err) { toast.error(err); }
  };
  const removeSpeaker = async (s, em) => { try { await api.delete(`/sessions/${s._id}/speakers/${encodeURIComponent(em)}`); reload(); } catch (err) { toast.error(err); } };
  const cancel = async (s) => {
    if (!window.confirm(conf.status === 'draft' ? `Delete "${s.title}"?` : `Cancel "${s.title}"? Registered attendees will be notified.`)) return;
    try { await api.delete(`/sessions/${s._id}`); reload(); } catch (err) { toast.error(err); }
  };
  const upload = async (s, file) => {
    const fd = new FormData(); fd.append('file', file);
    try { await api.post(`/sessions/${s._id}/slides`, fd); toast.success('Slides uploaded'); reload(); } catch (err) { toast.error(err); }
  };
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><p className="text-sm text-gray-500">{sessions.length} session(s) · times in your time zone</p><button className="btn-primary" onClick={() => setEdit('new')}>+ Add session</button></div>
      {sessions.length === 0 ? <Empty title="No sessions yet">Add the first talk, panel or workshop to build the agenda.</Empty> : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <div key={s._id} className={`card p-4 ${s.status === 'cancelled' ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-start gap-4">
                <div className="w-36 text-sm font-bold text-brand-700">{fmtDay(s.startTime)}<br />{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</div>
                <div className="min-w-[220px] flex-1">
                  <div className="flex items-center gap-2"><h3 className="font-semibold">{s.title}</h3><Badge>{s.type}</Badge>{s.status === 'cancelled' && <StatusBadge status="cancelled" />}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {s.speakers.map((sp) => (
                      <span key={sp.email} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs">
                        {sp.user ? sp.user.name : sp.email} <StatusBadge status={sp.status} />
                        <button className="ml-1 text-gray-400 hover:text-red-600" onClick={() => removeSpeaker(s, sp.email)} aria-label={`Remove ${sp.email}`}>✕</button>
                      </span>
                    ))}
                    {s.slides.map((f) => <a key={f.url} href={assetUrl(f.url)} target="_blank" rel="noreferrer" className="text-xs text-brand-600 underline">📎 {f.name}</a>)}
                  </div>
                </div>
                {s.status !== 'cancelled' && (
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-secondary btn-sm" onClick={() => setInvite(s)}>Invite speaker</button>
                    <label className="btn-secondary btn-sm cursor-pointer">Upload slides<input type="file" className="sr-only" accept=".pdf,.ppt,.pptx" onChange={(e) => e.target.files[0] && upload(s, e.target.files[0])} /></label>
                    <button className="btn-secondary btn-sm" onClick={() => setEdit(s)}>Edit</button>
                    {conf.status === 'published' && <Link className="btn-secondary btn-sm" to={`/sessions/${s._id}/live`}>Open room</Link>}
                    <button className="btn-ghost btn-sm text-red-600" onClick={() => cancel(s)}>{conf.status === 'draft' ? 'Delete' : 'Cancel'}</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal wide open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add session' : 'Edit session'}>
        {edit && <SessionModal conf={conf} session={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      </Modal>
      <Modal open={!!invite} onClose={() => setInvite(null)} title={invite ? `Invite a speaker to “${invite.title}”` : ''}>
        <form onSubmit={doInvite} className="space-y-4">
          <Field label="Speaker's email" hint="They get an email and an in-app invitation. New users are asked to sign up."><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button className="btn-primary">Send invitation</button>
        </form>
      </Modal>
    </div>
  );
}

function RegistrationsTab({ conf }) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useFetch(`/conferences/${conf._id}/registrations${status ? `?status=${status}` : ''}`, [status]);
  const decide = async (r, s) => { try { await api.patch(`/registrations/${r._id}`, { status: s }); toast.success(`Registration ${s}`); reload(); } catch (e) { toast.error(e); } };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {['', 'pending', 'approved', 'waitlisted', 'rejected', 'cancelled'].map((s) => <button key={s || 'all'} onClick={() => setStatus(s)} className={`badge px-3 py-1 ${status === s ? 'bg-brand-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'}`}>{s || 'All'}</button>)}
        <span className="ml-auto text-sm text-gray-500">{data ? `${data.seatsTaken} of ${data.capacity} seats taken` : ''}</span>
        <button className="btn-secondary btn-sm" onClick={() => downloadFile(`/conferences/${conf._id}/registrations/export`, 'registrations.csv').catch((e) => toast.error(e))}>Export CSV ⤓</button>
      </div>
      {loading || !data ? <Spinner /> : data.registrations.length === 0 ? <Empty title="No registrations here yet" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Registered</th>{conf.customQuestions.length > 0 && <th className="th">Answers</th>}<th className="th">Status</th><th className="th" /></tr></thead>
            <tbody>{data.registrations.map((r) => r.user && (
              <tr key={r._id}>
                <td className="td font-semibold">{r.user.name}</td>
                <td className="td text-gray-500">{r.user.email}</td>
                <td className="td text-gray-500">{fmtDateTime(r.createdAt)}</td>
                {conf.customQuestions.length > 0 && <td className="td max-w-xs text-xs text-gray-600">{r.answers.map((a) => a.answer).filter(Boolean).join(' · ') || '—'}</td>}
                <td className="td"><StatusBadge status={r.status} /></td>
                <td className="td whitespace-nowrap text-right">
                  {['pending', 'waitlisted', 'rejected'].includes(r.status) && <button className="btn-success btn-sm mr-1" onClick={() => decide(r, 'approved')}>Approve</button>}
                  {['pending', 'waitlisted', 'approved'].includes(r.status) && <button className="btn-ghost btn-sm text-red-600" onClick={() => decide(r, 'rejected')}>Reject</button>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ReportTab({ conf }) {
  const toast = useToast();
  const { data, loading, error } = useFetch(`/reports/conferences/${conf._id}`);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  const max = 100;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered" value={data.registrations.approved} hint={`${data.registrations.pending} pending · ${data.registrations.waitlisted} waitlisted`} />
        <StatCard label="Avg. attendance" value={`${data.avgAttendance}%`} hint="of registered attendees, per session" />
        <StatCard label="Avg. rating" value={data.avgRating ? `${data.avgRating} / 5` : '—'} hint={`${data.ratingCount} review(s)`} />
        <StatCard label="Certificates issued" value={data.certificates} />
      </div>
      <div className="card p-5">
        <div className="flex items-center justify-between"><h3 className="font-bold">Attendance per session</h3><button className="btn-secondary btn-sm" onClick={() => downloadFile(`/reports/conferences/${conf._id}/attendance.csv`, 'attendance.csv').catch((e) => toast.error(e))}>Attendance CSV ⤓</button></div>
        {data.perSession.length === 0 ? <p className="mt-4 text-sm text-gray-500">No sessions yet.</p> : (
          <div className="mt-6 flex h-56 items-end gap-3 border-b border-gray-200 px-2" role="img" aria-label="Attendance rate per session">
            {data.perSession.map((s) => (
              <div key={s._id} className="flex h-full flex-1 flex-col items-center justify-end">
                <span className="mb-1 text-xs font-semibold text-gray-600">{s.attendanceRate}%</span>
                <div className="w-full max-w-[56px] rounded-t-md bg-brand-500" style={{ height: `${(s.attendanceRate / max) * 85}%`, minHeight: 2 }} title={`${s.title}: ${s.attendees} attendees`} />
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-3 px-2 pt-2">{data.perSession.map((s) => <p key={s._id} className="flex-1 truncate text-center text-[11px] text-gray-500" title={s.title}>{s.title}</p>)}</div>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full"><thead><tr><th className="th">Session</th><th className="th">When</th><th className="th">Attendees</th><th className="th">Rating</th></tr></thead>
          <tbody>{data.perSession.map((s) => <tr key={s._id}><td className="td font-semibold">{s.title}</td><td className="td text-gray-500">{fmtDateTime(s.startTime)}</td><td className="td">{s.attendees} ({s.attendanceRate}%)</td><td className="td">{s.avgRating ? `${s.avgRating} ★ (${s.ratingCount})` : '—'}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}

function SettingsTab({ conf, reload }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [announcement, setAnnouncement] = useState('');
  const [coEmail, setCoEmail] = useState('');
  const act = async (fn, ok) => { try { const r = await fn(); toast.success(ok || (r.data && r.data.message) || 'Done'); reload(); return r; } catch (e) { toast.error(e); return null; } };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card space-y-3 p-5">
        <h3 className="font-bold">Status: <StatusBadge status={conf.status} /></h3>
        <div className="flex flex-wrap gap-2">
          <Link to={`/organizer/conferences/${conf._id}/edit`} className="btn-secondary">Edit details</Link>
          {conf.status === 'draft' && <button className="btn-success" onClick={() => act(() => api.patch(`/conferences/${conf._id}/publish`), 'Published! It now appears in the public listing.')}>Publish</button>}
          {conf.status === 'published' && <button className="btn-danger" onClick={() => { const reason = window.prompt('Cancel this conference? Attendees will be emailed. Optional reason:'); if (reason !== null) act(() => api.patch(`/conferences/${conf._id}/cancel`, { reason }), 'Conference cancelled'); }}>Cancel conference</button>}
          {['published', 'cancelled'].includes(conf.status) && <button className="btn-ghost" onClick={() => act(() => api.patch(`/conferences/${conf._id}/archive`), 'Archived')}>Archive</button>}
          {conf.status === 'draft' && <button className="btn-ghost text-red-600" onClick={async () => { if (window.confirm('Delete this draft?')) { const r = await act(() => api.delete(`/conferences/${conf._id}`), 'Draft deleted'); if (r) navigate('/organizer'); } }}>Delete draft</button>}
        </div>
      </div>
      <div className="card space-y-3 p-5">
        <h3 className="font-bold">Certificates</h3>
        <p className="text-sm text-gray-600">Issued automatically a day after the conference ends to attendees with at least {Math.round(conf.certificateThreshold * 100)}% attendance. You can also issue them now.</p>
        <button className="btn-secondary" onClick={() => act(() => api.post(`/conferences/${conf._id}/certificates`))}>Issue certificates now</button>
      </div>
      <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); act(() => api.post(`/conferences/${conf._id}/announcements`, { message: announcement })).then((r) => r && setAnnouncement('')); }}>
        <h3 className="font-bold">Send announcement</h3>
        <textarea className="input" rows={3} required maxLength={2000} placeholder="Message to all registered attendees (in-app and email)" value={announcement} onChange={(e) => setAnnouncement(e.target.value)} />
        <button className="btn-primary" disabled={conf.status !== 'published'}>Send to attendees</button>
      </form>
      <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); act(() => api.post(`/conferences/${conf._id}/co-organizers`, { email: coEmail }), 'Co-organizer added').then((r) => r && setCoEmail('')); }}>
        <h3 className="font-bold">Co-organizers</h3>
        <p className="text-sm text-gray-600">{conf.organizers.map((o) => o.name).join(', ')}</p>
        <div className="flex gap-2"><input className="input" type="email" required placeholder="organizer@example.com" value={coEmail} onChange={(e) => setCoEmail(e.target.value)} /><button className="btn-secondary">Add</button></div>
      </form>
    </div>
  );
}

export default function ManageConference() {
  const { id } = useParams();
  const [tab, setTab] = useState('agenda');
  const { data, loading, error, reload } = useFetch(`/conferences/${id}`);
  if (loading && !data) return <Spinner />;
  if (error) return <div className="mx-auto max-w-3xl p-8"><ErrorBox>{error}</ErrorBox></div>;
  const conf = data.conference;
  const tabs = [['agenda', 'Agenda'], ['registrations', 'Registrations'], ['report', 'Report'], ['settings', 'Settings']];
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/organizer" className="text-sm text-gray-500 hover:text-gray-800">← All conferences</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-2xl font-extrabold">{conf.title}</h1><p className="mt-1 text-sm text-gray-500">{fmtRange(conf.startDate, conf.endDate)} · {conf.seatsTaken}/{conf.capacity} seats · <StatusBadge status={conf.status} /></p></div>
        {conf.status !== 'draft' && <Link to={`/conferences/${conf._id}`} className="btn-secondary">View public page</Link>}
      </div>
      <div className="mt-6 flex gap-2 border-b" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={tab === k ? 'tab tab-active' : 'tab'}>{l}</button>)}
      </div>
      <div className="mt-6">
        {tab === 'agenda' && <AgendaTab conf={conf} sessions={data.sessions} reload={reload} />}
        {tab === 'registrations' && <RegistrationsTab conf={conf} />}
        {tab === 'report' && <ReportTab conf={conf} />}
        {tab === 'settings' && <SettingsTab conf={conf} reload={reload} />}
      </div>
    </div>
  );
}
