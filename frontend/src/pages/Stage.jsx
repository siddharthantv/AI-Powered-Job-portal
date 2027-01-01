import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, useLoad, run, Wait } from "../lib";
import Proctor from "./Proctor";

export default function Stage() {
  const { id } = useParams();
  const { data: a, error, reload } = useLoad(`/applications/${id}`);
  if (!a) return <><Wait error={error} />{error && <button onClick={reload}>Retry</button>}</>;
  const send = (body) => run(async () => { await api(`/applications/${id}/${a.stage}`, body); await reload(); });
  const Round = { task: Task, coding: Coding, interview: Interview }[a.stage];
  return (
    <>
      <h1>{a.title}</h1>
      <p>Stage: <b>{a.stage}</b></p>
      {Round
        ? <Proctor key={a.stage}>{(stream, switches) => <Round a={a} send={send} stream={stream} switches={switches} />}</Proctor>
        : <Link to="/inbox">See updates in your inbox</Link>}
    </>
  );
}

function Task({ a, send, switches }) {
  const [answer, setAnswer] = useState("");
  return (
    <>
      <p className="pre">{a.task}</p>
      <textarea rows="12" value={answer} onChange={(e) => setAnswer(e.target.value)} />
      <button disabled={!answer.trim()} onClick={() => send({ answer, switches: switches.current })}>Submit task</button>
    </>
  );
}

function Coding(props) {
  const [round, setRound] = useState(null);
  const [error, setError] = useState("");
  const start = () => { setError(""); api(`/applications/${props.a.id}/start`, {}).then(setRound, (e) => setError(e.message)); };
  useEffect(() => { start(); }, []);
  if (!round) return <><Wait error={error} />{error && <button onClick={start}>Retry</button>}</>;
  return <Editor {...props} a={round} />;
}

function Editor({ a, send, switches }) {
  const [code, setCode] = useState(["", ""]);
  const [left, setLeft] = useState(Math.round(a.left));
  const submit = useRef();
  submit.current = () => send({ code, switches: switches.current });
  useEffect(() => {
    const end = Date.now() + a.left * 1000;
    let done = false;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (!s && !done) { done = true; submit.current(); }
    }, 500);
    return () => clearInterval(t);
  }, [a.left]);
  return (
    <>
      <p>Time left: {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      {a.problems.map((q, i) => (
        <div key={i}>
          <p className="pre">{q}</p>
          <textarea rows="14" spellCheck="false" value={code[i]} onChange={(e) => setCode(code.map((c, j) => (j === i ? e.target.value : c)))} />
        </div>
      ))}
      <button onClick={() => submit.current()}>Submit code</button>
    </>
  );
}

function Interview({ a, send, stream, switches }) {
  const [videos, setVideos] = useState({});
  const [active, setActive] = useState(null);
  const recorder = useRef();
  const toggle = (i) => {
    if (active === i) return recorder.current.stop();
    const parts = [];
    const r = new MediaRecorder(stream, { videoBitsPerSecond: 250000 });
    r.ondataavailable = (e) => parts.push(e.data);
    const limit = setTimeout(() => r.state === "recording" && r.stop(), 120000);
    r.onstop = () => { clearTimeout(limit); setVideos((v) => ({ ...v, [i]: new Blob(parts, { type: "video/webm" }) })); setActive(null); };
    r.start();
    recorder.current = r;
    setActive(i);
  };
  const submit = () => {
    const form = new FormData();
    Object.entries(videos).forEach(([i, blob]) => form.append(`v${i}`, blob, `${i}.webm`));
    form.append("switches", switches.current);
    send(form);
  };
  return (
    <>
      {a.questions.map((q, i) => (
        <article key={i}>
          <p>{q}</p>
          <button disabled={active !== null && active !== i} onClick={() => toggle(i)}>
            {active === i ? "Stop recording" : videos[i] ? "Record again" : "Record answer (2 min max)"}
          </button>
        </article>
      ))}
      <button disabled={active !== null || Object.keys(videos).length < 3} onClick={submit}>Submit interview</button>
    </>
  );
}
