import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { openFile } from '../api/client';
import { useAuth, useFetch, useNow, useToast } from '../hooks';
import { Spinner, Empty, StatusBadge, PageHeader } from '../components/ui';
import { fmtDate, fmtDay, fmtTime, fmtRange, sessionState, dayKey } from '../utils/format';

export default function AttendeeDashboard() {
  const { user } = useAuth();
  const now = useNow();
  const toast = useToast();
  const regs = useFetch('/registrations/mine');
  const certs = useFetch('/certificates/mine');
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);

  const schedule = useMemo(() => {
    if (!regs.data) return [];
    const upcoming = regs.data.sessions.filter((s) => new Date(s.endTime) >= now)
      .filter((s) => !onlyBookmarks || (user.bookmarkedSessions || []).includes(s._id));
    const map = new Map();
    upcoming.forEach((s) => { const k = dayKey(s.startTime); if (!map.has(k)) map.set(k, { date: s.startTime, items: [] }); map.get(k).items.push(s); });
    return [...map.values()].slice(0, 5);
  }, [regs.data, now, onlyBookmarks, user.bookmarkedSessions]);

  const cancel = async (r) => {
    if (!window.confirm(`Cancel your registration for "${r.conference.title}"?`)) return;
    try { await api.delete(`/registrations/${r._id}`); toast.success('Registration cancelled'); regs.reload(); } catch (e) { toast.error(e); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title={`Hello, ${user.name.split(' ')[0]} 👋`} subtitle="Your schedule, registrations and certificates." actions={<Link to="/" className="btn-primary">Explore conferences</Link>} />
      {user.requestedRole && <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Your request for the <b>{user.requestedRole}</b> role is waiting for an administrator.</div>}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h2 className="font-bold">My schedule</h2>
              <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={onlyBookmarks} onChange={(e) => setOnlyBookmarks(e.target.checked)} /> Bookmarked only</label>
            </div>
            {regs.loading || !regs.data ? <Spinner label={regs.error || 'Loading…'} /> : schedule.length === 0 ? <p className="px-5 py-8 text-center text-sm text-gray-500">No upcoming sessions. Register for a conference to build your schedule.</p> : schedule.map((d) => (
              <div key={d.date}>
                <p className="bg-gray-50 px-5 py-1.5 text-xs font-semibold uppercase text-gray-500">{fmtDay(d.date)}</p>
                {d.items.map((s) => {
                  const st = sessionState(s, now);
                  return (
                    <div key={s._id} className="flex items-center gap-4 border-t border-gray-100 px-5 py-3">
                      <b className="w-14 text-sm text-brand-700">{fmtTime(s.startTime)}</b>
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.title}</p><p className="truncate text-xs text-gray-500">{s.conference.title}</p></div>
                      {st !== 'upcoming' && <StatusBadge status={st} />}
                      {['live', 'soon'].includes(st) && <Link to={`/sessions/${s._id}/live`} className="btn-primary btn-sm">Join</Link>}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>

          <section className="card overflow-hidden">
            <h2 className="border-b px-5 py-3 font-bold">My conferences</h2>
            {regs.loading || !regs.data ? <Spinner label={regs.error || 'Loading…'} /> : regs.data.registrations.length === 0 ? <div className="p-5"><Empty title="No registrations yet" action={<Link className="btn-primary" to="/">Browse conferences</Link>} /></div> : (
              <table className="w-full"><thead><tr><th className="th">Conference</th><th className="th">Dates</th><th className="th">Status</th><th className="th" /></tr></thead>
                <tbody>{regs.data.registrations.map((r) => (
                  <tr key={r._id}>
                    <td className="td"><Link to={`/conferences/${r.conference._id}`} className="font-semibold hover:text-brand-700">{r.conference.title}</Link></td>
                    <td className="td text-gray-500">{fmtRange(r.conference.startDate, r.conference.endDate)}</td>
                    <td className="td"><StatusBadge status={r.conference.status === 'cancelled' ? 'cancelled' : r.status} /></td>
                    <td className="td text-right">{new Date(r.conference.startDate) > now && r.conference.status === 'published' && <button className="text-xs font-semibold text-red-600" onClick={() => cancel(r)}>Cancel</button>}</td>
                  </tr>
                ))}</tbody></table>
            )}
          </section>
        </div>

        <section className="card h-fit p-5">
          <h2 className="font-bold">Certificates</h2>
          {certs.loading || !certs.data ? <Spinner label={certs.error || 'Loading…'} /> : certs.data.certificates.length === 0 ? <p className="mt-3 text-sm text-gray-500">Attend enough sessions of a conference to earn a certificate. It appears here after the conference ends.</p> : (
            <ul className="mt-2 divide-y">
              {certs.data.certificates.map((c) => (
                <li key={c._id} className="flex items-center gap-3 py-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-100 text-xl" aria-hidden="true">📜</div>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{c.conferenceTitle}</p><p className="text-xs text-gray-500">{c.certificateNo} · {fmtDate(c.issuedAt)}</p></div>
                  <button className="btn-secondary btn-sm" onClick={() => openFile(`/certificates/${c.certificateNo}/pdf`).catch((e) => toast.error(e))}>PDF</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
