import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { api, supabase } from "./lib";
import Login from "./pages/Login";
import { Jobs, Job } from "./pages/Jobs";
import Stage from "./pages/Stage";
import { Inbox, Admin } from "./pages/Other";
import "./style.css";

function App() {
  const [user, setUser] = useState(undefined);
  const load = () => api("/me").then(setUser, () => setUser(null));
  useEffect(() => { load(); }, []);
  if (user === undefined) return <p>Loading…</p>;
  if (!user) return <Login onDone={load} />;
  const logout = async () => { await supabase.auth.signOut(); location.assign("/"); };
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Vacancies</Link>
        {user.role === "candidate" && <Link to="/inbox">Inbox</Link>}
        {user.role === "admin" && <Link to="/admin">Recruiters</Link>}
        <span>{user.name} ({user.role})</span>
        <button onClick={logout}>Log out</button>
      </nav>
      <Routes>
        <Route path="/" element={<Jobs user={user} />} />
        <Route path="/jobs/:id" element={<Job user={user} />} />
        <Route path="/applications/:id" element={<Stage />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </BrowserRouter>
  );
}
createRoot(document.getElementById("root")).render(<App />);
