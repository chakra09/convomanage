import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../api/client';
import { useToast } from '../../hooks';
import { Field, ErrorBox, PageHeader, Spinner } from '../../components/ui';
import { toDateInput } from '../../utils/format';

const EMPTY = { title: '', description: '', category: 'Technology', startDate: '', endDate: '', capacity: 100, registrationMode: 'open', certificateThreshold: 0.75, customQuestions: '', invitedEmails: '' };
const CATEGORIES = ['Technology', 'Research', 'Workshop', 'Community', 'Business', 'Education', 'Health'];

export default function ConferenceForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get(`/conferences/${id}`).then((r) => {
      const c = r.data.conference;
      setForm({ ...EMPTY, ...c, startDate: toDateInput(c.startDate), endDate: toDateInput(c.endDate), customQuestions: (c.customQuestions || []).join('\n'), invitedEmails: (c.invitedEmails || []).join('\n') });
    }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (form.endDate < form.startDate) return setError('End date must be on or after the start date');
    setBusy(true);
    const fd = new FormData();
    ['title', 'description', 'category', 'capacity', 'registrationMode', 'certificateThreshold', 'customQuestions', 'invitedEmails'].forEach((k) => fd.append(k, form[k]));
    fd.append('startDate', new Date(`${form.startDate}T00:00:00`).toISOString());
    fd.append('endDate', new Date(`${form.endDate}T00:00:00`).toISOString());
    if (banner) fd.append('banner', banner);
    try {
      const r = id ? await api.patch(`/conferences/${id}`, fd) : await api.post('/conferences', fd);
      toast.success(id ? 'Conference saved' : 'Draft created. Now add sessions to the agenda.');
      navigate(`/organizer/conferences/${r.data.conference._id}`);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  if (loading) return <Spinner />;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title={id ? 'Edit conference' : 'New conference'} subtitle={id ? form.title : 'It starts as a draft that only you can see.'} />
      <form onSubmit={submit} className="card space-y-5 p-6">
        <ErrorBox>{error}</ErrorBox>
        <Field label="Title"><input className="input" required minLength={3} maxLength={140} value={form.title} onChange={set('title')} /></Field>
        <Field label="Description"><textarea className="input" required minLength={10} rows={5} value={form.description} onChange={set('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Category"><select className="input" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Start date"><input className="input" type="date" required value={form.startDate} onChange={set('startDate')} /></Field>
          <Field label="End date"><input className="input" type="date" required value={form.endDate} min={form.startDate} onChange={set('endDate')} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Capacity (seats)"><input className="input" type="number" min={1} required value={form.capacity} onChange={set('capacity')} /></Field>
          <Field label="Registration">
            <select className="input" value={form.registrationMode} onChange={set('registrationMode')}>
              <option value="open">Open: instant confirmation</option>
              <option value="approval">Approval required</option>
              <option value="invite">Invite only</option>
            </select>
          </Field>
          <Field label="Certificate after" hint="Share of sessions attended">
            <select className="input" value={form.certificateThreshold} onChange={set('certificateThreshold')}>{[0.5, 0.6, 0.75, 0.9, 1].map((v) => <option key={v} value={v}>{v * 100}% attendance</option>)}</select>
          </Field>
        </div>
        {form.registrationMode === 'invite' && (
          <Field label="Invited emails" hint="One per line"><textarea className="input" rows={3} value={form.invitedEmails} onChange={set('invitedEmails')} /></Field>
        )}
        <Field label="Registration questions (optional)" hint="One question per line, up to 10"><textarea className="input" rows={3} value={form.customQuestions} onChange={set('customQuestions')} placeholder="What do you hope to learn?" /></Field>
        <Field label="Banner image (optional)" hint="PNG, JPG or WebP, up to 5 MB"><input type="file" accept=".png,.jpg,.jpeg,.webp" className="text-sm" onChange={(e) => setBanner(e.target.files[0])} /></Field>
        <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Create draft'}</button><button type="button" className="btn-ghost" onClick={() => navigate(-1)}>Cancel</button></div>
      </form>
    </div>
  );
}
