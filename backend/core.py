import os
from functools import wraps, lru_cache
from dotenv import load_dotenv
from flask import request, abort, g
from supabase import create_client

load_dotenv()

@lru_cache
def sb():
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SECRET_KEY"])

def find(table, columns="*", **eq):
    q = sb().table(table).select(columns)
    for k, v in eq.items():
        q = q.eq(k, v)
    return q.order("id").execute().data

def first(table, **eq):
    r = find(table, **eq)
    return r[0] if r else None

def auth(*roles):
    def wrap(fn):
        @wraps(fn)
        def inner(*a, **kw):
            try:
                token = request.headers["Authorization"].split()[1]
                uid = sb().auth.get_user(token).user.id
            except Exception:
                abort(401, "Please log in again.")
            g.user = first("profiles", id=uid)
            if not g.user or not g.user["active"] or (roles and g.user["role"] not in roles):
                abort(403, "You do not have access to this.")
            return fn(*a, **kw)
        return inner
    return wrap

def body(*keys):
    d = request.get_json(silent=True) or {}
    out = [str(d.get(k, "")).strip()[:20000] for k in keys]
    if not all(out):
        abort(400, "Fill in every field.")
    return out

def managed_job(job_id):
    job = first("jobs", id=job_id)
    if not job or (g.user["role"] != "admin" and job["owner"] != g.user["id"]):
        abort(403, "Not your vacancy.")
    return job

def notify(a, subject, text):
    title = first("jobs", id=a["job_id"])["title"]
    sb().table("mail").insert({"user_id": a["user_id"], "subject": f"{title}: {subject}", "body": text}).execute()

def move(a, **changes):
    """Update only if the stage has not changed since it was read."""
    r = sb().table("applications").update(changes).eq("id", a["id"]).eq("stage", a["stage"]).execute().data
    if not r:
        abort(409, "Already submitted. Reload the page.")
    return r[0]
