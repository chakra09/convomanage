import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../hooks';
import { Logo } from '../components/Navbar';
import { ErrorBox, Field } from '../components/ui';

function Shell({ children, title, subtitle }) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden flex-1 flex-col bg-gradient-to-br from-brand-900 to-cyan-700 p-14 text-white lg:flex">
        <Logo light />
        <h1 className="mt-auto max-w-lg text-4xl font-extrabold leading-tight">Streamlining online conference management with efficiency and ease.</h1>
        <p className="mt-4 max-w-md text-brand-100">One platform for organizers, speakers and attendees: agendas, registration, live sessions, Q&amp;A and certificates.</p>
        <div className="mt-auto" />
      </div>
      <div className="flex w-full items-center justify-center bg-white p-8 lg:w-[560px]">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-2xl font-extrabold">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const { startSession, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dest = (location.state && location.state.from) || '/dashboard';
  useEffect(() => { if (user) navigate(dest, { replace: true }); }, [user, dest, navigate]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api.post('/auth/login', form); await startSession(r.data); navigate(dest, { replace: true }); }
    catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  return (
    <Shell title="Welcome back" subtitle="Log in to continue to your dashboard.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <Field label="Email"><input className="input" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <div className="text-right text-sm"><Link to="/forgot-password" className="font-semibold text-brand-600">Forgot password?</Link></div>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-gray-500">New to ConvoManage? <Link to="/register" className="font-semibold text-brand-600">Create an account</Link></p>
      <p className="mt-2 text-center text-sm"><Link to="/" className="text-gray-500 hover:text-gray-700">← Back to conferences</Link></p>
    </Shell>
  );
}

export function Register() {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', requestedRole: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api.post('/auth/register', form);
      if (r.data.needsVerification) setDone(r.data.message);
      else { await startSession(r.data); navigate('/dashboard'); }
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  if (done) return <Shell title="Check your email">{done}<p className="mt-6"><Link className="btn-primary" to="/login">Go to login</Link></p></Shell>;
  return (
    <Shell title="Create your account" subtitle="Join conferences, present sessions or organize your own.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <Field label="Full name"><input className="input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password" hint="At least 8 characters, including a number"><input className="input" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Field label="I want to" hint="Organizer and speaker roles are approved by an administrator">
          <select className="input" value={form.requestedRole} onChange={(e) => setForm({ ...form, requestedRole: e.target.value })}>
            <option value="">Attend conferences</option>
            <option value="speaker">Speak at conferences</option>
            <option value="organizer">Organize conferences</option>
          </select>
        </Field>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Creating account…' : 'Sign up'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-gray-500">Already have an account? <Link to="/login" className="font-semibold text-brand-600">Log in</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { const r = await api.post('/auth/forgot-password', { email }); setMsg(r.data.message); } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <h1 className="text-2xl font-extrabold">Reset your password</h1>
      <p className="mt-1 text-sm text-gray-500">Enter your email and we will send you a link valid for 30 minutes.</p>
      {msg ? <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{msg}</p> : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <ErrorBox>{error}</ErrorBox>
          <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button className="btn-primary w-full">Send reset link</button>
        </form>
      )}
    </div>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { const r = await api.post(`/auth/reset-password/${token}`, { password }); setMsg(r.data.message); } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <h1 className="text-2xl font-extrabold">Choose a new password</h1>
      {msg ? <div className="mt-6 space-y-4"><p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{msg}</p><Link className="btn-primary" to="/login">Log in</Link></div> : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <ErrorBox>{error}</ErrorBox>
          <Field label="New password" hint="At least 8 characters, including a number"><input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <button className="btn-primary w-full">Update password</button>
        </form>
      )}
    </div>
  );
}

export function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    api.get(`/auth/verify-email/${token}`).then((r) => setState({ msg: r.data.message })).catch((e) => setState({ error: errorMessage(e) }));
  }, [token]);
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">Email verification</h1>
      {state.loading && <p className="mt-4 text-gray-500">Verifying…</p>}
      {state.msg && <><p className="mt-4 text-emerald-700">{state.msg}</p><Link className="btn-primary mt-6" to="/login">Log in</Link></>}
      {state.error && <p className="mt-4 text-red-600">{state.error}</p>}
    </div>
  );
}
