import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { getSocket, emitAck } from '../api/socket';
import { useAuth, useToast } from '../hooks';
import { Spinner, Badge } from '../components/ui';
import { Logo } from '../components/Navbar';
import { fmtTime, assetUrl } from '../utils/format';

function ChatPanel({ sessionId, messages }) {
  const [text, setText] = useState('');
  const toast = useToast();
  const end = useRef(null);
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'end' }); }, [messages.length]);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    const r = await emitAck('chat:send', { sessionId, text });
    if (r.error) toast.error(r.error); else setText('');
  };
  return (
    <>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.length === 0 && <p className="text-center text-sm text-gray-400">No messages yet. Say hello!</p>}
        {messages.map((m) => (
          <div key={m._id} className="text-sm"><span className="font-semibold text-gray-800">{m.userName}</span> <span className="text-xs text-gray-400">{fmtTime(m.createdAt)}</span><p className="text-gray-700">{m.text}</p></div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t p-3"><label htmlFor="chat" className="sr-only">Message</label><input id="chat" className="input" placeholder="Type a message…" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} /><button className="btn-primary">Send</button></form>
    </>
  );
}

function QnaPanel({ sessionId, questions, isHost, onUpvoted }) {
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('open');
  const toast = useToast();
  const ask = async (e) => {
    e.preventDefault();
    const r = await emitAck('question:ask', { sessionId, text });
    if (r.error) toast.error(r.error); else { setText(''); toast.success('Question posted'); }
  };
  const act = async (event, payload) => {
    const r = await emitAck(event, { sessionId, ...payload });
    if (r.error) toast.error(r.error);
    else if (event === 'question:upvote') onUpvoted(payload.questionId);
  };
  const list = questions.filter((q) => (filter === 'open' ? !q.isAnswered : q.isAnswered)).filter((q) => isHost || !q.isHidden)
    .sort((a, b) => b.upvotes - a.upvotes || new Date(a.createdAt) - new Date(b.createdAt));
  return (
    <>
      <div className="flex gap-2 border-b px-4 py-2 text-xs">
        {['open', 'answered'].map((f) => <button key={f} onClick={() => setFilter(f)} className={`badge ${filter === f ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-600'}`}>{f === 'open' ? 'Open' : 'Answered'} ({questions.filter((q) => (f === 'open' ? !q.isAnswered : q.isAnswered) && (isHost || !q.isHidden)).length})</button>)}
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {list.length === 0 && <p className="text-center text-sm text-gray-400">{filter === 'open' ? 'No questions yet. Ask the first one!' : 'No answered questions yet.'}</p>}
        {list.map((q) => (
          <div key={q._id} className={`card flex gap-3 p-3 ${q.isHidden ? 'opacity-50' : ''}`}>
            <button className={`flex w-10 flex-col items-center rounded-md py-1 text-sm font-bold ${q.upvotedByMe ? 'bg-brand-100 text-brand-700' : 'text-brand-600 hover:bg-brand-50'}`} onClick={() => act('question:upvote', { questionId: q._id })} disabled={q.upvotedByMe} aria-label={`Upvote, ${q.upvotes} votes`}>▲<span>{q.upvotes}</span></button>
            <div className="flex-1">
              <p className="text-sm font-medium leading-snug">{q.text}</p>
              <p className="mt-1 text-xs text-gray-500">{q.askedByName}{q.isAnswered && <> · <Badge tone="green">Answered</Badge></>}{q.isHidden && <> · <Badge tone="red">Hidden</Badge></>}</p>
              {isHost && (
                <div className="mt-2 flex gap-2">
                  <button className="btn-secondary btn-sm" onClick={() => act('question:moderate', { questionId: q._id, isAnswered: !q.isAnswered })}>{q.isAnswered ? 'Reopen' : 'Mark answered'}</button>
                  <button className="btn-ghost btn-sm" onClick={() => act('question:moderate', { questionId: q._id, isHidden: !q.isHidden })}>{q.isHidden ? 'Unhide' : 'Hide'}</button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={ask} className="flex gap-2 border-t p-3"><label htmlFor="ask" className="sr-only">Question</label><input id="ask" className="input" placeholder="Ask a question…" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} /><button className="btn-primary">Ask</button></form>
    </>
  );
}

function PollsPanel({ sessionId, polls, isHost, onVoted }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const create = async (e) => {
    e.preventDefault();
    const r = await emitAck('poll:create', { sessionId, question: q, options: opts });
    if (r.error) toast.error(r.error); else { setQ(''); setOpts(['', '']); }
  };
  const vote = async (pollId, optionIndex) => {
    const r = await emitAck('poll:vote', { sessionId, pollId, optionIndex });
    if (r.error) toast.error(r.error); else onVoted(pollId);
  };
  const close = async (pollId) => { await emitAck('poll:close', { sessionId, pollId }); };
  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      {isHost && (
        <form onSubmit={create} className="card space-y-2 p-3">
          <p className="text-sm font-bold">New poll</p>
          <input className="input" placeholder="Question" value={q} onChange={(e) => setQ(e.target.value)} />
          {opts.map((o, i) => <input key={i} className="input" placeholder={`Option ${i + 1}`} value={o} onChange={(e) => { const a = [...opts]; a[i] = e.target.value; setOpts(a); }} />)}
          <div className="flex gap-2">{opts.length < 6 && <button type="button" className="btn-ghost btn-sm" onClick={() => setOpts([...opts, ''])}>+ Option</button>}<button className="btn-primary btn-sm ml-auto">Launch poll</button></div>
        </form>
      )}
      {polls.length === 0 && <p className="text-center text-sm text-gray-400">No polls yet.</p>}
      {polls.map((p) => {
        const total = p.options.reduce((a, o) => a + o.votes, 0);
        const showResults = p.votedByMe || !p.isOpen || isHost;
        return (
          <div key={p._id} className="card p-3">
            <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{p.question}</p>{p.isOpen ? <Badge tone="green">Open</Badge> : <Badge>Closed</Badge>}</div>
            <div className="mt-2 space-y-1.5">
              {p.options.map((o, i) => {
                const pct = total ? Math.round((o.votes / total) * 100) : 0;
                return showResults ? (
                  <div key={i} className="relative overflow-hidden rounded-md bg-gray-100 px-3 py-1.5 text-sm">
                    <div className="absolute inset-y-0 left-0 bg-brand-200" style={{ width: `${pct}%` }} />
                    <div className="relative flex justify-between"><span>{o.text}</span><span className="font-semibold">{pct}% ({o.votes})</span></div>
                  </div>
                ) : <button key={i} className="btn-secondary btn-sm w-full justify-start" onClick={() => vote(p._id, i)}>{o.text}</button>;
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-gray-500"><span>{total} vote{total === 1 ? '' : 's'}</span>{isHost && p.isOpen && <button className="font-semibold text-red-600" onClick={() => close(p._id)}>Close poll</button>}</div>
          </div>
        );
      })}
    </div>
  );
}

export default function LiveRoom() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('qna');
  const [chat, setChat] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [polls, setPolls] = useState([]);
  const [presence, setPresence] = useState(0);

  useEffect(() => {
    let alive = true;
    let socket = null;
    const handlers = {
      'chat:new': (m) => setChat((c) => [...c.slice(-199), m]),
      'question:new': (q) => setQuestions((qs) => (qs.some((x) => x._id === q._id) ? qs : [...qs, { ...q, upvotedByMe: false }])),
      'question:update': (u) => setQuestions((qs) => qs.map((q) => (q._id === u._id ? { ...q, ...u } : q))),
      'poll:new': (p) => setPolls((ps) => [{ ...p, votedByMe: false }, ...ps]),
      'poll:update': (p) => setPolls((ps) => ps.map((x) => (x._id === p._id ? { ...x, ...p, votedByMe: x.votedByMe } : x))),
      presence: (p) => setPresence(p.count),
    };
    (async () => {
      try {
        const j = await api.get(`/sessions/${id}/join`);
        const room = await api.get(`/sessions/${id}/room`);
        if (!alive) return;
        setInfo(j.data);
        setChat(room.data.chat); setQuestions(room.data.questions); setPolls(room.data.polls);
        socket = getSocket();
        const join = () => socket.emit('session:join', id, () => {});
        if (socket) {
          Object.entries(handlers).forEach(([e, fn]) => socket.on(e, fn));
          socket.on('connect', join);
          if (socket.connected) join();
        }
      } catch (e) { if (alive) setError(errorMessage(e)); }
    })();
    return () => {
      alive = false;
      if (socket) { Object.entries(handlers).forEach(([e, fn]) => socket.off(e, fn)); socket.emit('session:leave', id); }
      api.post(`/sessions/${id}/leave`).catch(() => {});
    };
  }, [id]);

  const jitsiSrc = useMemo(() => {
    if (!info || info.meeting.type !== 'jitsi') return null;
    const name = encodeURIComponent(JSON.stringify(user ? user.name : 'Guest'));
    return `https://${info.meeting.domain}/${info.meeting.room}#userInfo.displayName=${name}&config.prejoinPageEnabled=false&config.startWithVideoMuted=${info.role !== 'host'}&config.startWithAudioMuted=${info.role !== 'host'}`;
  }, [info, user]);

  if (error) return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-xl font-bold">Can’t join this session</h1>
      <p className="mt-2 text-gray-600">{error}</p>
      <button className="btn-secondary mt-6" onClick={() => navigate(-1)}>← Go back</button>
    </div>
  );
  if (!info) return <Spinner label="Joining session…" />;
  const isHost = info.role === 'host';
  const s = info.session;
  const markUpvoted = (qid) => setQuestions((qs) => qs.map((q) => (q._id === qid ? { ...q, upvotedByMe: true } : q)));
  const markVoted = (pid) => setPolls((ps) => ps.map((p) => (p._id === pid ? { ...p, votedByMe: true } : p)));

  return (
    <div className="flex h-screen flex-col bg-slate-950">
      <header className="flex h-14 items-center gap-4 bg-slate-900 px-4 text-white">
        <Logo light />
        <Badge tone="red">● LIVE</Badge>
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.title}</p><p className="truncate text-xs text-slate-400">{s.conference.title} · {fmtTime(s.startTime)} – {fmtTime(s.endTime)}</p></div>
        <span className="hidden text-sm text-slate-300 sm:inline">👥 {presence} in room</span>
        {isHost && <Badge tone="brand">Host</Badge>}
        <Link to={`/conferences/${s.conference._id}`} className="btn-danger btn-sm">Leave</Link>
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-[300px] flex-1 flex-col p-3">
          {jitsiSrc && (
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>Video by Jitsi Meet</span>
              <a href={`https://${info.meeting.domain}/${info.meeting.room}`} target="_blank" rel="noreferrer" className="font-semibold text-slate-200 underline">Open video in a new tab ↗</a>
            </div>
          )}
          {jitsiSrc ? (
            <iframe title="Live video" src={jitsiSrc} allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write" className="h-full w-full flex-1 rounded-xl bg-black" />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl bg-slate-800 text-center text-white">
              <p className="text-lg font-semibold">This session runs on an external meeting link</p>
              <a className="btn-primary mt-4" href={info.meeting.url} target="_blank" rel="noreferrer">Open meeting ↗</a>
            </div>
          )}
          {s.slides && s.slides.length > 0 && <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-300">Slides: {s.slides.map((f) => <a key={f.url} href={assetUrl(f.url)} target="_blank" rel="noreferrer" className="underline">{f.name}</a>)}</div>}
        </div>
        <aside className="flex h-[50vh] w-full flex-col bg-white lg:h-auto lg:w-96">
          <div className="flex border-b" role="tablist">
            {[['chat', 'Chat'], ['qna', `Q&A (${questions.filter((q) => !q.isHidden || isHost).length})`], ['polls', 'Polls']].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`flex-1 ${tab === k ? 'tab tab-active' : 'tab'}`} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          {tab === 'chat' && <ChatPanel sessionId={id} messages={chat} />}
          {tab === 'qna' && <QnaPanel sessionId={id} questions={questions} isHost={isHost} onUpvoted={markUpvoted} />}
          {tab === 'polls' && <PollsPanel sessionId={id} polls={polls} isHost={isHost} onVoted={markVoted} />}
        </aside>
      </div>
    </div>
  );
}
