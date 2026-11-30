import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth, useFetch, useNow, useToast } from '../hooks';
import { Spinner, ErrorBox, Badge, StatusBadge, Modal, Avatar, Field } from '../components/ui';
import { gradientFor } from '../components/ConferenceCard';
import { fmtRange, fmtTime, fmtDay, dayKey, sessionState, timeZoneLabel, assetUrl } from '../utils/format';

function FeedbackForm({ session, existing, onSaved }) {
  const [rating, setRating] = useState(existing ? existing.rating : 0);
  const [comment, setComment] = useState(existing ? existing.comment : '');
  const toast = useToast();
  const save = async () => {
    try { await api.post(`/sessions/${session._id}/feedback`, { rating, comment }); toast.success('Thanks for your feedback!'); onSaved(); }
    catch (e) { toast.error(e); }
  };
  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} className={`text-3xl ${n <= rating ? 'text-amber-400' : 'text-gray-300'}`}>★</button>
        ))}
      </div>
      <Field label="Comment (optional)"><textarea className="input" rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
      <button className="btn-primary" disabled={!rating} onClick={save}>Submit feedback</button>
    </div>
  );
}

export default function ConferenceDetails() {
  const { id } = useParams();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow();
  const { data, loading, error, reload } = useFetch(`/conferences/${id}`, [user && user._id]);
  const fb = useFetch(user ? '/sessions/feedback/mine' : null, [user && user._id]);
  const [day, setDay] = useState(null);
  const [regOpen, setRegOpen] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [feedbackFor, setFeedbackFor] = useState(null);
  const [busy, setBusy] = useState(false);

  const days = useMemo(() => {
    if (!data) return [];
    const map = new Map();
    data.sessions.forEach((s) => { const k = dayKey(s.startTime); if (!map.has(k)) map.set(k, { key: k, date: s.startTime, sessions: [] }); map.get(k).sessions.push(s); });
    return [...map.values()];
  }, [data]);

  if (loading) return <Spinner />;
  if (error) return <div className="mx-auto max-w-3xl p-8"><ErrorBox>{error}</ErrorBox></div>;
  const { conference: c, myRegistration: reg, isOrganizer } = data;
  const current = days.find((d) => d.key === day) || days[0];
  const registered = reg && reg.status === 'approved';
  const seatsLeft = c.capacity - c.seatsTaken;
  const myFeedback = (sid) => fb.data && fb.data.feedback.find((f) => f.session === sid);
  const bookmarked = (sid) => user && user.bookmarkedSessions && user.bookmarkedSessions.includes(sid);

  const doRegister = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/conferences/${id}/register`, { answers: c.customQuestions.map((q, i) => ({ question: q, answer: answers[i] || '' })) });
      toast.success(r.data.message); setRegOpen(false); reload();
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };
  const startRegister = () => {
    if (!user) return navigate('/login', { state: { from: `/conferences/${id}` } });
    if (c.customQuestions.length) setRegOpen(true); else doRegister();
  };
  const cancelReg = async () => {
    if (!window.confirm('Cancel your registration?')) return;
    try { await api.delete(`/registrations/${reg._id}`); toast.success('Registration cancelled'); reload(); } catch (e) { toast.error(e); }
  };
  const toggleBookmark = async (sid) => {
    try { const r = await api.post(`/users/me/bookmarks/${sid}`); setUser({ ...user, bookmarkedSessions: r.data.bookmarkedSessions.map(String) }); } catch (e) { toast.error(e); }
  };

  const ended = new Date(c.endDate) < new Date(new Date().setHours(0, 0, 0, 0));
  let regButton = null;
  if (c.status !== 'published') regButton = <StatusBadge status={c.status} />;
  else if (reg && reg.status !== 'cancelled') regButton = (
    <div className="text-right">
      <StatusBadge status={reg.status} />
      {new Date() < new Date(c.startDate) && <button onClick={cancelReg} className="ml-3 text-sm text-white/90 underline">Cancel</button>}
    </div>
  );
  else if (!ended) regButton = <button className="btn bg-white px-6 py-3 text-brand-700 hover:bg-brand-50" disabled={busy} onClick={startRegister}>{seatsLeft > 0 ? (c.registrationMode === 'approval' ? 'Request to register' : 'Register') : 'Join waitlist'}</button>;

  return (
    <div>
      <div className={`relative bg-gradient-to-br ${gradientFor(c._id)} text-white`}>
        {c.bannerUrl && <img src={assetUrl(c.bannerUrl)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 py-10">
          <div>
            <div className="flex gap-2"><span className="badge bg-white/20 text-white">{c.category} · Online</span>{c.registrationMode === 'invite' && <span className="badge bg-white/20 text-white">Invite only</span>}</div>
            <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">{c.title}</h1>
            <p className="mt-2 text-white/90">{fmtRange(c.startDate, c.endDate)} · Times shown in your time zone ({timeZoneLabel()})</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {regButton}
            <span className="text-sm text-white/90">{c.seatsTaken} of {c.capacity} seats taken</span>
            {isOrganizer && <Link to={`/organizer/conferences/${c._id}`} className="btn-secondary btn-sm">Manage conference</Link>}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="mb-3 text-lg font-bold">Agenda</h2>
          {days.length === 0 ? <p className="text-gray-500">The agenda will be published soon.</p> : (
            <>
              <div className="mb-4 flex flex-wrap gap-2" role="tablist">
                {days.map((d, i) => (
                  <button key={d.key} role="tab" aria-selected={current.key === d.key} onClick={() => setDay(d.key)} className={current.key === d.key ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>Day {i + 1} · {fmtDay(d.date)}</button>
                ))}
              </div>
              <div className="space-y-3">
                {current.sessions.map((s) => {
                  const st = sessionState(s, now);
                  const canJoin = (registered && ['live', 'soon'].includes(st)) || (isOrganizer && st !== 'cancelled' && st !== 'ended');
                  const mine = myFeedback(s._id);
                  return (
                    <div key={s._id} className={`card flex flex-wrap items-center gap-4 p-4 ${st === 'live' ? 'border-brand-300 bg-brand-50' : ''} ${st === 'cancelled' ? 'opacity-60' : ''}`}>
                      <div className="w-28 shrink-0 font-bold text-brand-700">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</div>
                      <div className="min-w-[200px] flex-1">
                        <h3 className={`font-semibold ${st === 'cancelled' ? 'line-through' : ''}`}>{s.title}</h3>
                        {s.speakers.length > 0 && <p className="mt-0.5 text-sm text-gray-500">🎤 {s.speakers.filter((x) => x.user).map((x) => x.user.name).join(', ')}</p>}
                        {s.abstract && <p className="mt-1 line-clamp-2 text-sm text-gray-600">{s.abstract}</p>}
                        {s.slides && s.slides.length > 0 && <p className="mt-1 text-xs">{s.slides.map((f) => <a key={f.url} href={assetUrl(f.url)} target="_blank" rel="noreferrer" className="mr-3 text-brand-600 underline">📎 {f.name}</a>)}</p>}
                        {s.recordingUrl && st === 'ended' && <a href={s.recordingUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-brand-600 underline">▶ Watch recording</a>}
                      </div>
                      <Badge>{s.type}</Badge>
                      {st !== 'upcoming' && <StatusBadge status={st} />}
                      {canJoin && <Link to={`/sessions/${s._id}/live`} className="btn-primary btn-sm">Join now</Link>}
                      {user && st === 'upcoming' && registered && (
                        <button className="btn-secondary btn-sm" onClick={() => toggleBookmark(s._id)} aria-pressed={bookmarked(s._id)}>{bookmarked(s._id) ? '★ In my schedule' : '☆ Bookmark'}</button>
                      )}
                      {registered && ['live', 'ended'].includes(st) && (
                        <button className="btn-ghost btn-sm" onClick={() => setFeedbackFor(s)}>{mine ? `Your rating: ${mine.rating}★` : 'Rate session'}</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <h3 className="font-bold">About this conference</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">{c.description}</p>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div><dt className="inline font-semibold">Organizer: </dt><dd className="inline">{c.organizers.map((o) => o.name).join(', ')}</dd></div>
              <div><dt className="inline font-semibold">Sessions: </dt><dd className="inline">{data.sessions.filter((s) => s.status !== 'cancelled').length}</dd></div>
              <div><dt className="inline font-semibold">Certificate: </dt><dd className="inline">{Math.round(c.certificateThreshold * 100)}% attendance</dd></div>
            </dl>
          </div>
          {data.sessions.some((s) => s.speakers.length) && (
            <div className="card p-5">
              <h3 className="font-bold">Speakers</h3>
              <ul className="mt-3 space-y-3">
                {[...new Map(data.sessions.flatMap((s) => s.speakers.filter((x) => x.user && x.status === 'accepted').map((x) => [x.user._id, x.user]))).values()].map((u) => (
                  <li key={u._id} className="flex items-center gap-3"><Avatar user={u} /><div><p className="text-sm font-semibold">{u.name}</p>{u.organization && <p className="text-xs text-gray-500">{u.organization}</p>}</div></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <Modal open={regOpen} onClose={() => setRegOpen(false)} title={`Register for ${c.title}`}>
        <div className="space-y-4">
          {c.customQuestions.map((q, i) => (
            <Field key={q} label={q}><input className="input" value={answers[i] || ''} onChange={(e) => { const a = [...answers]; a[i] = e.target.value; setAnswers(a); }} /></Field>
          ))}
          <button className="btn-primary w-full" disabled={busy} onClick={doRegister}>Confirm registration</button>
        </div>
      </Modal>
      <Modal open={!!feedbackFor} onClose={() => setFeedbackFor(null)} title={feedbackFor ? `Rate “${feedbackFor.title}”` : ''}>
        {feedbackFor && <FeedbackForm session={feedbackFor} existing={myFeedback(feedbackFor._id)} onSaved={() => { setFeedbackFor(null); fb.reload(); }} />}
      </Modal>
    </div>
  );
}
