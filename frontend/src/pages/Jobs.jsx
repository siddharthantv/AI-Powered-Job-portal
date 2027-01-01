import { Link, useParams, useNavigate } from "react-router-dom";
import { api, useLoad, run, fields, Wait } from "../lib";

export function Jobs({ user }) {
  const { data, error, reload } = useLoad("/jobs");
  if (!data) return <Wait error={error} />;
  const create = (e) => { e.preventDefault(); const form = e.target; run(async () => { await api("/jobs", fields(e)); form.reset(); reload(); }); };
  return (
    <>
      <h1>Vacancies</h1>
      {data.map((j) => <article key={j.id}><Link to={`/jobs/${j.id}`}>{j.title}</Link></article>)}
      {!data.length && <p>No vacancies yet.</p>}
      {user.role === "recruiter" && (
        <form onSubmit={create}>
          <h2>Post a vacancy</h2>
          <label>Title<input name="title" required /></label>
          {[["description", "Description"], ["criteria", "Requirements"], ["task", "Problem task"]].map(([n, l]) => (
            <label key={n}>{l}<textarea name={n} required /></label>
          ))}
          <label>Coding pass score<input name="cutoff" type="number" min="0" max="100" defaultValue="60" /></label>
          <button>Post vacancy</button>
        </form>
      )}
    </>
  );
}

export function Job({ user }) {
  const { id } = useParams();
  const { data, error, reload } = useLoad("/jobs");
  const job = data?.find((j) => String(j.id) === id);
  if (!job) return <Wait error={error || (data && "Vacancy not found.")} />;
  return (
    <>
      <h1>{job.title}</h1>
      {user.role !== "candidate" && <button onClick={() => run(async () => { await api(`/jobs/${job.id}/toggle`, {}); reload(); })}>{job.open ? "Close" : "Reopen"} vacancy</button>}
      <p className="pre">{job.description}</p>
      <h2>Requirements</h2>
      <p className="pre">{job.criteria}</p>
      {user.role === "candidate" ? <Apply user={user} jobId={job.id} /> : <Candidates jobId={job.id} />}
    </>
  );
}

function Apply({ user, jobId }) {
  const go = useNavigate();
  const { data, error } = useLoad("/applications");
  if (!data) return <Wait error={error} />;
  const mine = data.find((a) => a.job_id === jobId);
  if (mine) return <Link to={`/applications/${mine.id}`}>Continue your application</Link>;
  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    run(async () => go(`/applications/${(await api(`/jobs/${jobId}/apply`, form)).id}`));
  };
  return (
    <form onSubmit={submit}>
      <h2>Apply</h2>
      <label>Name<input name="name" defaultValue={user.name} required /></label>
      <label>Email<input name="email" type="email" defaultValue={user.email} required /></label>
      <label>Phone<input name="phone" required /></label>
      <label>Resume<input name="resume" type="file" accept=".pdf,.docx,.txt" required /></label>
      <p>Your answers are sent to an AI service. Interview videos are stored for HR.</p>
      <button>Submit application</button>
    </form>
  );
}

function Candidates({ jobId }) {
  const { data, error, reload } = useLoad(`/jobs/${jobId}/applications`);
  if (!data) return <Wait error={error} />;
  const decide = (id, result) => run(async () => { await api(`/applications/${id}/decide`, { result }); reload(); });
  return (
    <>
      <h2>Candidates</h2>
      {data.map((a) => (
        <article key={a.id}>
          <b>{a.name}</b> ({a.email}, {a.phone}): {a.stage}
          <p>Screening: {a.screen_score} {a.screen_note}<br />Coding: {a.code_score} {a.code_note}<br />Proctoring: {a.flags}</p>
          <details>
            <summary>Submissions</summary>
            <p className="pre">{a.resume}</p>
            <p className="pre">{a.task_answer}</p>
            {a.code?.map((c, i) => <pre key={i}>{c}</pre>)}
          </details>
          {a.videos.map((src, i) => <div key={src}><p>{a.questions[i]}</p><video src={src} controls width="100%" /></div>)}
          {a.stage === "review" && (
            <p>
              <button onClick={() => decide(a.id, "selected")}>Pass and send offer</button>{" "}
              <button onClick={() => decide(a.id, "rejected")}>Reject</button>
            </p>
          )}
        </article>
      ))}
      {!data.length && <p>No applications yet.</p>}
    </>
  );
}
