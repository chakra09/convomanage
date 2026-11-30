import { Link } from 'react-router-dom';
import { fmtRange, assetUrl } from '../utils/format';
import { Badge } from './ui';

const GRADIENTS = ['from-brand-600 to-cyan-500', 'from-violet-600 to-pink-500', 'from-sky-500 to-emerald-500', 'from-rose-500 to-amber-500', 'from-slate-800 to-brand-600', 'from-emerald-600 to-sky-500'];
export const gradientFor = (id = '') => GRADIENTS[parseInt(String(id).slice(-2), 16) % GRADIENTS.length];

export default function ConferenceCard({ c }) {
  const full = c.seatsTaken >= c.capacity;
  return (
    <Link to={`/conferences/${c._id}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      {c.bannerUrl ? <img src={assetUrl(c.bannerUrl)} alt="" className="h-28 w-full object-cover" /> : <div className={`h-28 bg-gradient-to-br ${gradientFor(c._id)}`} />}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2"><Badge>{c.category}</Badge>{c.registrationMode === 'approval' && <Badge tone="yellow">Approval</Badge>}</div>
        <h3 className="mt-2 font-bold text-gray-900 group-hover:text-brand-700">{c.title}</h3>
        <p className="mt-1 text-sm text-gray-500">📅 {fmtRange(c.startDate, c.endDate)} · Online</p>
        <div className="mt-auto flex items-center justify-between pt-4 text-xs text-gray-500">
          <span>{full ? 'Full: waitlist open' : `${c.capacity - c.seatsTaken} of ${c.capacity} seats left`}</span>
          <span className="font-semibold text-brand-600">View →</span>
        </div>
      </div>
    </Link>
  );
}
