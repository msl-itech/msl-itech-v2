create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- Adresses autorisées à devenir administrateur (gérées côté serveur uniquement).
create table public.admin_invites (
  email text primary key,
  created_at timestamptz not null default now()
);
grant all on public.admin_invites to service_role;
alter table public.admin_invites enable row level security;

-- Donne le rôle admin à l'utilisateur connecté si son courriel confirmé est autorisé.
create or replace function public.claim_admin_role()
returns boolean language plpgsql security definer set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _email text;
begin
  if _uid is null then return false; end if;
  if exists (select 1 from public.user_roles where user_id = _uid and role = 'admin') then
    return true;
  end if;
  select lower(u.email) into _email from auth.users u
   where u.id = _uid and u.email_confirmed_at is not null;
  if _email is null then return false; end if;
  if not exists (select 1 from public.admin_invites i where lower(i.email) = _email) then
    return false;
  end if;
  insert into public.user_roles (user_id, role) values (_uid, 'admin')
  on conflict (user_id, role) do nothing;
  return true;
end;
$$;
revoke execute on function public.claim_admin_role() from public, anon;
grant execute on function public.claim_admin_role() to authenticated;

create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  session_id text not null,
  path text not null,
  referrer_host text,
  lang text,
  device text
);
create index site_visits_created_at_idx on public.site_visits (created_at desc);
grant select on public.site_visits to authenticated;
grant all on public.site_visits to service_role;
alter table public.site_visits enable row level security;
create policy "Admins read site visits" on public.site_visits
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.chat_questions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  conversation_id text not null,
  question text not null,
  topic text not null default 'Autre',
  page_path text,
  palier text,
  position int not null default 1
);
create index chat_questions_created_at_idx on public.chat_questions (created_at desc);
grant select on public.chat_questions to authenticated;
grant all on public.chat_questions to service_role;
alter table public.chat_questions enable row level security;
create policy "Admins read chat questions" on public.chat_questions
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Résumé pour la page admin. S'exécute avec les droits de l'appelant :
-- un compte non administrateur ne voit aucune ligne, donc que des zéros.
create or replace function public.admin_dashboard(_days int default 30)
returns jsonb language sql stable security invoker set search_path = public
as $$
  with params as (
    select least(greatest(coalesce(_days, 30), 1), 365) as d,
           (now() at time zone 'Africa/Casablanca')::date as today
  ),
  days as (
    select generate_series(p.today - (p.d - 1), p.today, interval '1 day')::date as day
    from params p
  ),
  v as (
    select (sv.created_at at time zone 'Africa/Casablanca')::date as day, sv.*
    from public.site_visits sv, params p
    where sv.created_at >= ((p.today - (p.d - 1))::timestamp at time zone 'Africa/Casablanca')
  ),
  q as (
    select (cq.created_at at time zone 'Africa/Casablanca')::date as day, cq.*
    from public.chat_questions cq, params p
    where cq.created_at >= ((p.today - (p.d - 1))::timestamp at time zone 'Africa/Casablanca')
  )
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'visits', (select count(distinct session_id) from v),
      'page_views', (select count(*) from v),
      'conversations', (select count(distinct conversation_id) from q),
      'questions', (select count(*) from q)
    ),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'visits', (select count(distinct session_id) from v where v.day = d.day),
        'page_views', (select count(*) from v where v.day = d.day),
        'conversations', (select count(distinct conversation_id) from q where q.day = d.day),
        'questions', (select count(*) from q where q.day = d.day)
      ) order by d.day), '[]'::jsonb) from days d
    ),
    'top_pages', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.page_views desc, t.path), '[]'::jsonb) from (
        select path, count(*) as page_views, count(distinct session_id) as visits
        from v group by path order by count(*) desc, path limit 15
      ) t
    ),
    'sources', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.visits desc, t.source), '[]'::jsonb) from (
        select coalesce(nullif(referrer_host, ''), 'Accès direct') as source,
               count(distinct session_id) as visits
        from v group by 1 order by 2 desc, 1 limit 10
      ) t
    ),
    'devices', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.visits desc, t.device), '[]'::jsonb) from (
        select coalesce(nullif(device, ''), 'inconnu') as device,
               count(distinct session_id) as visits
        from v group by 1
      ) t
    ),
    'topics', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.questions desc, t.topic), '[]'::jsonb) from (
        select topic, count(*) as questions from q group by topic
      ) t
    ),
    'top_questions', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.times desc, t.last_asked desc), '[]'::jsonb) from (
        select min(question) as question, count(*) as times, max(created_at) as last_asked
        from q group by lower(btrim(question))
        order by count(*) desc, max(created_at) desc limit 20
      ) t
    ),
    'chat_pages', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.conversations desc, t.page_path), '[]'::jsonb) from (
        select coalesce(nullif(page_path, ''), 'inconnue') as page_path,
               count(distinct conversation_id) as conversations
        from q group by 1 order by 2 desc, 1 limit 10
      ) t
    )
  );
$$;
revoke execute on function public.admin_dashboard(int) from public, anon;
grant execute on function public.admin_dashboard(int) to authenticated, service_role;