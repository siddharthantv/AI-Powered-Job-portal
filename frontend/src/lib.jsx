import { createClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY);

export async function api(path, body) {
  const { data } = await supabase.auth.getSession();
  const form = body instanceof FormData;
  const res = await fetch("/api" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${data.session?.access_token}`, ...(body && !form && { "Content-Type": "application/json" }) },
    body: body && (form ? body : JSON.stringify(body)),
  });
  const out = await res.json().catch(() => ({ error: "The API is not reachable." }));
  if (!res.ok || out.error) throw new Error(out.error);
  return out;
}

export function useLoad(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const reload = useCallback(() => api(path).then((d) => { setData(d); setError(""); }, (e) => setError(e.message)), [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}

export const run = async (fn) => { try { await fn(); } catch (e) { alert(e.message); } };
export const fields = (e) => Object.fromEntries(new FormData(e.target));
export const Wait = ({ error }) => <p>{error || "Loading…"}</p>;
