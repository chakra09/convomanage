import { Link } from 'react-router-dom';
import { useFetch } from '../../hooks';
import { Spinner, Empty, StatCard, StatusBadge, PageHeader, ErrorBox } from '../../components/ui';
import { fmtRange } from '../../utils/format';

export default function OrganizerDashboard() {
  const stats = useFetch('/reports/organizer');
  const list = useFetch('/conferences?mine=1&limit=50');
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <PageHeader title="Organizer dashboard" subtitle="Create conferences, build agendas and follow registrations." actions={<Link to="/organizer/new" className="btn-primary">+ New conference</Link>} />
      {stats.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="My conferences" value={stats.data.conferences} />
          <StatCard label="Published" value={stats.data.published} />
          <StatCard label="Registered attendees" value={stats.data.registrations} hint="approved, all conferences" />
          <StatCard label="Pending approvals" value={stats.data.pending} hint={stats.data.pending ? 'needs review' : 'all clear'} />
        </div>
      )}
      <section className="card mt-6 overflow-hidden">
        <h2 className="border-b px-5 py-3 font-bold">My conferences</h2>
        <ErrorBox>{list.error}</ErrorBox>
        {list.loading || !list.data ? <Spinner /> : list.data.items.length === 0 ? (
          <div className="p-5"><Empty title="No conferences yet" action={<Link to="/organizer/new" className="btn-primary">Create your first conference</Link>}>Start with a draft; publish it when the agenda is ready.</Empty></div>
        ) : (
          <table className="w-full">
            <thead><tr><th className="th">Conference</th><th className="th">Dates</th><th className="th">Seats</th><th className="th">Status</th><th className="th" /></tr></thead>
            <tbody>{list.data.items.map((c) => (
              <tr key={c._id}>
                <td className="td font-semibold">{c.title}</td>
                <td className="td text-gray-500">{fmtRange(c.startDate, c.endDate)}</td>
                <td className="td">{c.seatsTaken} / {c.capacity}</td>
                <td className="td"><StatusBadge status={c.status} /></td>
                <td className="td text-right"><Link to={`/organizer/conferences/${c._id}`} className="btn-secondary btn-sm">Manage</Link></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
