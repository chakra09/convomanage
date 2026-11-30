import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import ConferenceCard from '../components/ConferenceCard';
import { Spinner, Empty, ErrorBox } from '../components/ui';
import { useFetch } from '../hooks';

export default function Home() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const page = Number(params.get('page') || 1);
  const [text, setText] = useState(q);
  const [categories, setCategories] = useState([]);
  const qs = new URLSearchParams({ ...(q && { q }), ...(category && { category }), page: String(page), limit: '9' }).toString();
  const { data, loading, error } = useFetch(`/conferences?${qs}`, [qs]);

  useEffect(() => { api.get('/conferences/categories').then((r) => setCategories(r.data.categories)).catch(() => {}); }, []);
  const set = (k, v) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); if (k !== 'page') p.delete('page'); setParams(p); };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <section className="rounded-2xl bg-gradient-to-br from-brand-700 to-cyan-600 px-8 py-10 text-white">
        <h1 className="text-3xl font-extrabold md:text-4xl">Find and join online conferences</h1>
        <p className="mt-2 max-w-2xl text-brand-50">Register, attend live sessions, ask questions and get certificates, all in one place.</p>
        <form className="mt-6 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); set('q', text.trim()); }} role="search">
          <label htmlFor="search" className="sr-only">Search conferences</label>
          <input id="search" className="input flex-1" placeholder="Search conferences, topics or descriptions" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn bg-white text-brand-700 hover:bg-brand-50">Search</button>
        </form>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <span className="mr-2 font-bold">Upcoming</span>
        {['', ...categories].map((c) => (
          <button key={c || 'all'} onClick={() => set('category', c)} className={`badge px-3 py-1 ${category === c ? 'bg-brand-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'}`}>{c || 'All'}</button>
        ))}
        {q && <button className="ml-2 text-sm text-brand-600" onClick={() => { setText(''); set('q', ''); }}>Clear “{q}” ✕</button>}
      </div>

      <div className="mt-6">
        <ErrorBox>{error}</ErrorBox>
        {loading ? <Spinner /> : data && data.items.length === 0 ? (
          <Empty title="No conferences found">Try another search or category.</Empty>
        ) : data && (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.items.map((c) => <ConferenceCard key={c._id} c={c} />)}</div>
            {data.pages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => set('page', String(page - 1))}>← Previous</button>
                <span className="text-sm text-gray-500">Page {page} of {data.pages}</span>
                <button className="btn-secondary btn-sm" disabled={page >= data.pages} onClick={() => set('page', String(page + 1))}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
