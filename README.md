# Yogyata

Yogyata is an AI powered job portal.
it 
## Setup

1. Supabase: create a project, run `supabase/schema.sql` in the SQL editor. For local testing, turn off "Confirm email" in Auth settings.
2. API:
   ```bash
   cd backend && python -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt && cp .env.example .env   # fill in
   python app.py
   ```
3. Web (second terminal):
   ```bash
   cd frontend && cp .env.example .env   # project URL + publishable key
   npm install && npm run dev
   ```
4. First admin: sign up as a candidate, then run in the SQL editor:
   `update profiles set role='admin' where email='you@example.com';`
   then log in through the recruiter login.

The secret key belongs only in `backend/.env`.

## Docker

After Supabase step 1:

```bash
cp .env.example .env   # fill in
docker compose up --build -d
```

Open http://localhost:8080. Logs: `docker compose logs -f`. Stop: `docker compose down`.

---

- [ ] Main task & TODO
  - [x] Backend & AI integration (Siddharthan)
  - [ ] Frontend Improvement (Faisal)
  - [ ] Technical writing and the documentation (Mirdhula)

---

> [!NOTE]
> This project is developed by us to satisfy the college project assignment given during the semester holidays.

---
