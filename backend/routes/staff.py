from flask import Blueprint, g, abort, request
from core import sb, find, first, auth, body, managed_job, notify, move

bp = Blueprint("staff", __name__)

@bp.get("/jobs")
@auth()
def jobs():
    role = g.user["role"]
    eq = {"owner": g.user["id"]} if role == "recruiter" else {"open": True} if role == "candidate" else {}
    return find("jobs", **eq)

@bp.post("/jobs")
@auth("recruiter")
def create_job():
    keys = ("title", "description", "criteria", "task", "cutoff")
    row = dict(zip(keys, body(*keys)))
    if not row["cutoff"].isdigit() or int(row["cutoff"]) > 100:
        abort(400, "Pass score must be 0 to 100.")
    return sb().table("jobs").insert({**row, "cutoff": int(row["cutoff"]), "owner": g.user["id"]}).execute().data[0]

@bp.post("/jobs/<int:job_id>/toggle")
@auth("recruiter", "admin")
def toggle_job(job_id):
    job = managed_job(job_id)
    sb().table("jobs").update({"open": not job["open"]}).eq("id", job_id).execute()
    return {}

@bp.get("/jobs/<int:job_id>/applications")
@auth("recruiter", "admin")
def applications(job_id):
    managed_job(job_id)
    out = find("applications", job_id=job_id)
    for a in out:
        a["videos"] = []
        if a["questions"] and a["stage"] in ("review", "selected", "rejected"):
            bucket = sb().storage.from_("videos")
            a["videos"] = [bucket.create_signed_url(f"{a['id']}/{i}.webm", 3600)["signedURL"] for i in range(3)]
    return out

@bp.post("/applications/<int:app_id>/decide")
@auth("recruiter", "admin")
def decide(app_id):
    a = first("applications", id=app_id) or abort(404)
    job = managed_job(a["job_id"])
    (result,) = body("result")
    if a["stage"] != "review" or result not in ("selected", "rejected"):
        abort(409, "Not awaiting a decision.")
    move(a, stage=result)
    if result == "selected":
        notify(a, "offer letter", f"Dear {a['name']},\n\nWe are pleased to offer you the position of {job['title']}. HR will share terms and joining details.")
    else:
        notify(a, "application result", "You were not selected. Thank you for your time.")
    return {}

@bp.get("/recruiters")
@auth("admin")
def recruiters():
    return find("profiles", role="recruiter")

@bp.post("/recruiters")
@auth("admin")
def add_recruiter():
    name, email, password = body("name", "email", "password")
    try:
        user = sb().auth.admin.create_user({"email": email, "password": password, "email_confirm": True,
                                            "user_metadata": {"name": name}}).user
    except Exception as e:
        abort(400, str(e))
    sb().table("profiles").update({"role": "recruiter"}).eq("id", user.id).execute()
    return {}

@bp.post("/recruiters/<uid>/toggle")
@auth("admin")
def toggle(uid):
    u = first("profiles", id=uid, role="recruiter") or abort(404)
    sb().table("profiles").update({"active": not u["active"]}).eq("id", uid).execute()
    return {}
