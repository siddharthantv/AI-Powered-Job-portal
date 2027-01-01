import io, types, copy
import ai, core
from app import app

DB = {"profiles": [], "jobs": [], "applications": [], "mail": []}
DEFAULTS = {"jobs": {"open": True}, "applications": {"stage": "task", "flags": "", **dict.fromkeys(
    ("problems", "deadline", "code", "questions", "task_answer", "screen_score", "code_score"))}}

class Q:
    def __init__(s, t): s.t, s.f, s.op = t, {}, None
    def select(s, *a): return s
    def order(s, *a): return s
    def eq(s, k, v): s.f[k] = v; return s
    def insert(s, row): s.op = ("i", row); return s
    def update(s, row): s.op = ("u", row); return s
    def execute(s):
        rows = [r for r in DB[s.t] if all(r.get(k) == v for k, v in s.f.items())]
        if s.op and s.op[0] == "i":
            rows = [{"id": len(DB[s.t]) + 1, **DEFAULTS.get(s.t, {}), **s.op[1]}]
            DB[s.t] += rows
        elif s.op:
            for r in rows: r.update(s.op[1])
        return types.SimpleNamespace(data=copy.deepcopy(rows))

NS = types.SimpleNamespace
bucket = NS(upload=lambda *a: None, create_signed_url=lambda p, t: {"signedURL": p})
fake = NS(table=Q, storage=NS(from_=lambda n: bucket), auth=NS(get_user=lambda t: NS(user=NS(id=t))))

def test_flow(monkeypatch):
    monkeypatch.setattr(core, "sb", lambda: fake)
    for m in ("routes.staff", "routes.candidate"):
        monkeypatch.setattr(m + ".sb", lambda: fake)
    monkeypatch.setattr(ai, "score", lambda *a: (80, "ok"))
    monkeypatch.setattr(ai, "items", lambda i, n, d: ["q"] * n)
    for uid, role in (("r", "recruiter"), ("o", "recruiter"), ("c", "candidate")):
        DB["profiles"].append({"id": uid, "role": role, "active": True})
    c = app.test_client()
    def call(u, path, json=None, code=200, **kw):
        h = {"Authorization": "Bearer " + u}
        r = c.post("/api" + path, json=json, headers=h, **kw) if json is not None or kw else c.get("/api" + path, headers=h)
        assert r.status_code == code, (path, r.json)
        return r.json
    call("r", "/jobs", dict(title="t", description="d", criteria="c", task="t", cutoff="60"))
    call("c", "/jobs", {}, 403)
    call("c", "/jobs/1/apply", data={"name": "n", "email": "e", "phone": "1", "resume": (io.BytesIO(b"python " * 20), "r.txt")})
    call("c", "/applications/1/start", {}, 409)
    call("c", "/applications/1/task", {"answer": "a"})
    assert call("c", "/applications/1/start", {})["left"] > 1100
    call("c", "/applications/1/coding", {"code": ["x", "y"]})
    call("c", "/applications/1")
    call("c", "/applications/1/interview", data={f"v{i}": (io.BytesIO(b"v"), "v.webm") for i in range(3)})
    call("o", "/jobs/1/applications", code=403)
    assert len(call("r", "/jobs/1/applications")[0]["videos"]) == 3
    call("o", "/applications/1/decide", {"result": "selected"}, 403)
    call("r", "/applications/1/decide", {"result": "selected"})
    assert "offer letter" in call("c", "/mail")[0]["subject"]
