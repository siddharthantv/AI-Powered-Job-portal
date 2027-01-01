create table profiles(id uuid primary key references auth.users on delete cascade, name text, email text,
  role text not null default 'candidate' check(role in('admin','recruiter','candidate')), active boolean not null default true);
create table jobs(id bigint generated always as identity primary key, owner uuid not null references profiles,
  title text not null, description text not null, criteria text not null, task text not null,
  cutoff int not null default 60 check(cutoff between 0 and 100), open boolean not null default true);
create table applications(id bigint generated always as identity primary key, job_id bigint not null references jobs,
  user_id uuid not null references profiles, name text, email text, phone text, resume text,
  stage text not null default 'task' check(stage in('task','coding','interview','review','selected','rejected')),
  task_answer text, screen_score int, screen_note text, problems jsonb, deadline double precision, code jsonb,
  code_score int, code_note text, questions jsonb, flags text not null default '', unique(job_id,user_id));
create table mail(id bigint generated always as identity primary key, user_id uuid not null references profiles,
  subject text, body text, sent timestamptz default now());

-- RLS on with no policies: browsers cannot read or write tables. Only the Flask API (secret key) can.
alter table profiles enable row level security;
alter table jobs enable row level security;
alter table applications enable row level security;
alter table mail enable row level security;

create function new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id,name,email) values(new.id, new.raw_user_meta_data->>'name', new.email);
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
insert into storage.buckets(id,name,public,file_size_limit) values('videos','videos',false,52428800);
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
