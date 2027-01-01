import { useState } from "react";
import { api, supabase, fields, run } from "../lib";

export default function Login({ onDone }) {
  const [portal, setPortal] = useState("candidate");
  const [signup, setSignup] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const { name, email, password } = fields(e);
    run(async () => {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email, password, options: { data: { name } } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) return alert("Check your email to confirm, then log in.");
      const me = await api("/me");
      if ((me.role === "candidate") !== (portal === "candidate")) {
        await supabase.auth.signOut();
        throw new Error("Use the other login for this account.");
      }
      onDone();
    });
  };
  return (
    <form onSubmit={submit}>
      <h1>{portal === "candidate" ? "Candidate" : "Recruiter"} {signup ? "sign up" : "login"}</h1>
      {signup && <label>Name<input name="name" required /></label>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength="8" required /></label>
      <button>{signup ? "Create account" : "Log in"}</button>{" "}
      <button type="button" onClick={() => { setPortal(portal === "candidate" ? "recruiter" : "candidate"); setSignup(false); }}>
        Switch to {portal === "candidate" ? "recruiter" : "candidate"}
      </button>{" "}
      {portal === "candidate" && <button type="button" onClick={() => setSignup(!signup)}>{signup ? "I have an account" : "New here"}</button>}
    </form>
  );
}
