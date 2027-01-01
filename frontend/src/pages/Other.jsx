import { api, useLoad, run, fields, Wait } from "../lib";

export function Inbox() {
  const { data, error } = useLoad("/mail");
  if (!data) return <Wait error={error} />;
  return (
    <>
      <h1>Inbox</h1>
      {data.map((m) => <article key={m.id}><b>{m.subject}</b> <small>{new Date(m.sent).toLocaleString()}</small><p className="pre">{m.body}</p></article>)}
      {!data.length && <p>Nothing yet.</p>}
    </>
  );
}

export function Admin() {
  const { data, error, reload } = useLoad("/recruiters");
  if (!data) return <Wait error={error} />;
  const add = (e) => { e.preventDefault(); const form = e.target; run(async () => { await api("/recruiters", fields(e)); form.reset(); reload(); }); };
  return (
    <>
      <h1>Recruiters</h1>
      {data.map((u) => (
        <article key={u.id}>{u.name} ({u.email}){" "}
          <button onClick={() => run(async () => { await api(`/recruiters/${u.id}/toggle`, {}); reload(); })}>{u.active ? "Disable" : "Enable"}</button>
        </article>
      ))}
      <form onSubmit={add}>
        <h2>Add recruiter</h2>
        <label>Name<input name="name" required /></label>
        <label>Email<input name="email" type="email" required /></label>
        <label>Password<input name="password" type="password" minLength="8" required /></label>
        <button>Add recruiter</button>
      </form>
    </>
  );
}
