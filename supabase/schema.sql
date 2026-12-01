-- Salt City FC database. Run this once in Supabase > SQL Editor.
-- Before running, edit the squad list at the bottom: put each member's real sign-in email.

-- ---------- Tables ----------
create table if not exists public.players (
  id text primary key,
  name text not null,
  short text not null,
  initials text not null,
  color text not null default '#4e79e3',
  role text not null default 'member' check (role in ('member', 'admin', 'guest')),
  email text not null,
  photo text,
  cover text,
  ign text default '',
  prefs jsonb default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  active boolean not null default true,
  setup_done boolean not null default false,
  has_password boolean not null default false
);
drop index if exists public.players_email_active;
create unique index players_email_active on public.players (lower(email)) where active and email <> '';

create table if not exists public.nights (
  id text primary key,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'live' check (status in ('live', 'ended')),
  hosts jsonb not null default '[]'::jsonb
);
create unique index if not exists one_live_night on public.nights ((status)) where status = 'live';

create table if not exists public.matches (
  id text primary key,
  night_id text references public.nights (id) on delete set null,
  no int not null default 1,
  a jsonb not null,
  b jsonb not null,
  ga int not null default 0 check (ga between 0 and 99),
  gb int not null default 0 check (gb between 0 and 99),
  status text not null default 'waiting' check (status in ('waiting', 'admin', 'approved', 'rejected')),
  approved_by text,
  approved_via text,
  logged_by text,
  at timestamptz not null default now(),
  proof text,
  reject_reason text,
  edit_note text
);

create table if not exists public.host_requests (
  id text primary key,
  night_id text references public.nights (id) on delete cascade,
  "by" text not null,
  at timestamptz not null default now(),
  agrees jsonb not null default '[]'::jsonb,
  status text not null default 'open'
);

create table if not exists public.nominations (
  id text primary key,
  name text not null,
  email text default '',
  "by" text,
  reason text default '',
  at timestamptz not null default now(),
  status text not null default 'open',
  votes jsonb not null default '{}'::jsonb,
  closed_at timestamptz,
  rejected_by_admin boolean default false
);

create table if not exists public.reports (
  id text primary key,
  match_id text references public.matches (id) on delete cascade,
  "by" text not null,
  reason text not null,
  note text default '',
  at timestamptz not null default now(),
  status text not null default 'open'
);

create table if not exists public.comments (
  id text primary key,
  match_id text references public.matches (id) on delete cascade,
  "by" text not null,
  text text not null check (char_length(text) <= 300),
  at timestamptz not null default now()
);

create table if not exists public.reactions (
  id text primary key,
  match_id text references public.matches (id) on delete cascade,
  "by" text not null,
  emoji text not null
);

create table if not exists public.notifications (
  id text primary key,
  "to" text not null,
  "from" text,
  kind text not null,
  title text,
  body text,
  ref text,
  at timestamptz not null default now(),
  read boolean not null default false
);

-- ---------- Who is signed in ----------
create or replace function public.my_player() returns public.players
language sql stable security definer set search_path = public as $$
  select * from public.players where lower(email) = lower(auth.jwt() ->> 'email') and active limit 1;
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where lower(email) = lower(auth.jwt() ->> 'email') and active);
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.players where lower(email) = lower(auth.jwt() ->> 'email') and active and role = 'admin');
$$;

-- Sign-in screen: is this email on the squad list? Only squad emails get in.
create or replace function public.member_lookup(p_email text)
returns table (id text, name text, has_password boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.has_password from public.players p
  where lower(p.email) = lower(trim(p_email)) and p.active limit 1;
$$;
grant execute on function public.member_lookup(text) to anon, authenticated;

-- After a member adds a password, their email alone no longer signs them in.
create or replace function public.mark_password_set() returns void
language sql security definer set search_path = public as $$
  update public.players set has_password = true where lower(email) = lower(auth.jwt() ->> 'email') and active;
$$;
grant execute on function public.mark_password_set() to authenticated;

-- Only squad emails can create a sign-in account.
create or replace function public.only_squad_signups() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.players where lower(email) = lower(new.email) and active) then
    raise exception 'This email is not on the squad list.';
  end if;
  return new;
end $$;
drop trigger if exists only_squad_signups on auth.users;
create trigger only_squad_signups before insert on auth.users for each row execute function public.only_squad_signups();

-- ---------- Row level security ----------
alter table public.players enable row level security;
alter table public.nights enable row level security;
alter table public.matches enable row level security;
alter table public.host_requests enable row level security;
alter table public.nominations enable row level security;
alter table public.reports enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.notifications enable row level security;

do $$
declare t text;
begin
  foreach t in array array['players','nights','matches','host_requests','nominations','reports','comments','reactions','notifications'] loop
    execute format('drop policy if exists "members read" on public.%I', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_member())', t);
  end loop;
  foreach t in array array['nights','matches','host_requests','nominations','reports','comments','reactions','notifications'] loop
    execute format('drop policy if exists "members write" on public.%I', t);
    execute format('create policy "members write" on public.%I for insert to authenticated with check (public.is_member())', t);
    execute format('drop policy if exists "members update" on public.%I', t);
    execute format('create policy "members update" on public.%I for update to authenticated using (public.is_member()) with check (public.is_member())', t);
  end loop;
end $$;

-- Deletes: your own reaction, otherwise admins only (removing a match and its comments).
drop policy if exists "own reaction delete" on public.reactions;
create policy "own reaction delete" on public.reactions for delete to authenticated using ("by" = (public.my_player()).id or public.is_admin());
drop policy if exists "admin delete" on public.matches;
create policy "admin delete" on public.matches for delete to authenticated using (public.is_admin());
drop policy if exists "admin delete" on public.comments;
create policy "admin delete" on public.comments for delete to authenticated using (public.is_admin());
drop policy if exists "admin delete" on public.reports;
create policy "admin delete" on public.reports for delete to authenticated using (public.is_admin());

-- Players: admins add and edit anyone. Members edit only their own profile, and cannot make themselves admin.
drop policy if exists "admin insert" on public.players;
create policy "admin insert" on public.players for insert to authenticated with check (public.is_admin());
drop policy if exists "member add guest" on public.players;
create policy "member add guest" on public.players for insert to authenticated with check (role = 'guest' and coalesce(email, '') = '' and (public.my_player()).id is not null);
drop policy if exists "admin update" on public.players;
create policy "admin update" on public.players for update to authenticated using (public.is_admin()) with check (true);
drop policy if exists "self update" on public.players;
create policy "self update" on public.players for update to authenticated
  using (id = (public.my_player()).id)
  with check (id = (public.my_player()).id and role = (public.my_player()).role and active and lower(email) = lower(auth.jwt() ->> 'email'));

-- ---------- Live updates ----------
do $$
declare t text;
begin
  foreach t in array array['players','nights','matches','host_requests','nominations','reports','comments','reactions','notifications'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------- Photos (proof screenshots, profile photos, home covers) ----------
insert into storage.buckets (id, name, public) values ('proofs', 'proofs', true) on conflict (id) do nothing;
drop policy if exists "members upload" on storage.objects;
create policy "members upload" on storage.objects for insert to authenticated with check (bucket_id = 'proofs' and public.is_member());

-- ---------- Squad list ----------
-- Put each member's real email (lowercase). Admins can add, edit and remove members later in Admin tools.
insert into public.players (id, name, short, initials, color, role, email, setup_done) values
  ('tamim',  'Tamim Khan',          'Tamim',  'TK', '#ff7a2f', 'admin',  'tamimkhan110@gmail.com',  true),
  ('naeem',  'Naeem Ahmed',         'Naeem',  'NA', '#2f6bff', 'admin',  'naeem@mail.com',  true),
  ('haider', 'Abdul Haider Lasker', 'Haider', 'HL', '#8e5cf7', 'member', 'haider@mail.com', true),
  ('adnan',  'Adnan E Hasin',       'Adnan',  'AE', '#f5a524', 'member', 'adnan@mail.com',  true),
  ('aihan',  'Aihan Navid Nowroz',  'Aihan',  'AN', '#0bb5a5', 'member', 'aihan@mail.com',  true),
  ('akash',  'Akash Karmaker',      'Akash',  'AK', '#00a3c4', 'member', 'akash@mail.com',  true),
  ('aranna', 'Aranna Das',          'Aranna', 'AD', '#7b5cff', 'member', 'aranna@mail.com', true),
  ('galib',  'Galib Ahmed Turjo',   'Galib',  'GT', '#e0457b', 'member', 'galib@mail.com',  true),
  ('abrar',  'Md Abrarul Islam',    'Abrar',  'AI', '#5b6bff', 'member', 'abrar@mail.com',  true),
  ('minhaj', 'Minhaj ur Rahman',    'Minhaj', 'MR', '#12b886', 'member', 'minhaj@mail.com', true),
  ('tawhid', 'Tawhidul Islam',      'Tawhid', 'TI', '#3d8bfd', 'member', 'tawhid@mail.com', true)
on conflict (id) do nothing;
