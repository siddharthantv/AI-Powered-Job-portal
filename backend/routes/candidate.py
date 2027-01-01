import time
from flask import Blueprint, g, abort, request
import ai
from core import sb, find, first, auth, body, notify, move

bp = Blueprint("candidate", __name__)
SHOWN = ("id", "stage", "problems", "questions", "deadline")

def own(app_id, stage=None):
    a = first("applications", id=app_id, user_id=g.user["id"]) or abort(404)
    if stage and a["stage"] != stage:
        abort(409, "This step is not open.")
    return a

def view(a):
    job = first("jobs", id=a["job_id"])
    left = max(0, a["deadline"] - time.time()) if a["deadline"] else 0
    return {**{k: a[k] for k in SHOWN}, "title": job["title"], "task": job["task"], "left": left}

@bp.get("/applications")
@auth("candidate")
def mine():
    return find("applications", "id,stage,job_id,jobs(title)", user_id=g.user["id"])

@bp.post("/jobs/<int:job_id>/apply")
@auth("candidate")
def apply(job_id):
    first("jobs", id=job_id, open=True) or abort(404, "This vacancy is closed.")
    if first("applications", job_id=job_id, user_id=g.user["id"]):
        abort(409, "You already applied.")
    f, form = request.files.get("resume"), request.form
    if not f or not all(form.get(k) for k in ("name", "email", "phone")):
        abort(400, "Fill in every field.")
    data = f.read(5 * 1024 * 1024 + 1)
    try:
        assert len(data) <= 5 * 1024 * 1024
        text = ai.extract_text(f.filename, data)
    except Exception:
        abort(400, "Upload a readable PDF, DOCX or TXT resume under 5 MB.")
    a = sb().table("applications").insert({"job_id": job_id, "user_id": g.user["id"], "resume": text,
        **{k: form[k][:200] for k in ("name", "email", "phone")}}).execute().data[0]
    notify(a, "application received", "Next: complete the proctored task.")
    return {"id": a["id"]}

@bp.get("/applications/<int:app_id>")
@auth("candidate")
def stage(app_id):
    a = own(app_id)
    job = first("jobs", id=a["job_id"])
    if a["stage"] == "interview" and not a["questions"]:
        q = ai.items("Write 3 short managerial interview questions.", 3, {"role": job["title"], "resume": a["resume"]})
        a = move(a, questions=q)
    return view(a)

@bp.post("/applications/<int:app_id>/start")
@auth("candidate")
def start(app_id):
    a = own(app_id, "coding")
    if not a["problems"]:
        job = first("jobs", id=a["job_id"])
        p = ai.items("Write 2 self-contained coding problems with examples, solvable together in 20 minutes.",
                     2, {"role": job["title"], "criteria": job["criteria"]})
        a = move(a, problems=p, deadline=time.time() + 1200)
    return view(a)

def flags(a, name):
    n = str((request.get_json(silent=True) or request.form).get("switches", 0))
    return f"{a['flags']}{name}: {n[:4]} tab switches. "

@bp.post("/applications/<int:app_id>/task")
@auth("candidate")
def task(app_id):
    a = own(app_id, "task")
    (answer,) = body("answer")
    a = move(a, task_answer=answer, stage="coding", flags=flags(a, "Task"))
    job = first("jobs", id=a["job_id"])
    try:
        s, note = ai.score("Assess this resume and task answer against the role.",
                           {"criteria": job["criteria"], "task": job["task"], "answer": answer, "resume": a["resume"]})
        move(a, screen_score=s, screen_note=note)
    except Exception:
        move(a, screen_note="AI screening failed. Review manually.")
    notify(a, "coding round open", "2 problems, 20 minutes. The timer starts when you open the round.")
    return {}

@bp.post("/applications/<int:app_id>/coding")
@auth("candidate")
def coding(app_id):
    a = own(app_id, "coding")
    if not a["problems"]:
        abort(409, "Open the round first.")
    if a["code"] is None:
        sent = (request.get_json(silent=True) or {}).get("code") or []
        on_time = time.time() <= a["deadline"] + 30
        code = [str(x)[:20000] for x in sent[:2]] if on_time else []
        a = move(a, code=code, flags=flags(a, "Coding"))
    s, note = ai.score("Grade these solutions for correctness and quality. Blank answers earn nothing.",
                       {"problems": a["problems"], "solutions": a["code"]})
    passed = s >= first("jobs", id=a["job_id"])["cutoff"]
    move(a, code_score=s, code_note=note, stage="interview" if passed else "rejected")
    notify(a, "coding result", f"Score {s}/100. " + ("You move to the interview." if passed else "You were not selected."))
    return {}

@bp.post("/applications/<int:app_id>/interview")
@auth("candidate")
def interview(app_id):
    a = own(app_id, "interview")
    videos = [request.files[f"v{i}"].read() for i in range(3) if f"v{i}" in request.files]
    if len(videos) != 3 or any(not 0 < len(v) <= 50 * 1024 * 1024 for v in videos):
        abort(400, "Send all 3 recordings, each under 50 MB.")
    for i, v in enumerate(videos):
        sb().storage.from_("videos").upload(f"{a['id']}/{i}.webm", v, {"content-type": "video/webm", "upsert": "true"})
    move(a, stage="review", flags=flags(a, "Interview"))
    notify(a, "interview received", "HR is reviewing your responses.")
    return {}

@bp.get("/mail")
@auth("candidate")
def mail():
    return find("mail", user_id=g.user["id"])[::-1]
