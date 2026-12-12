-- "Until mastered" pronunciation quota: one row per learner, activity and practised text.
-- A mastered row never gets another check. Otherwise the first day allows
-- first-day checks and each later day allows the daily number; nothing rolls over.
create table if not exists public.pronunciation_mastery (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_id uuid not null,
  target_key text not null,
  first_day date not null,
  last_day date not null,
  day_count integer not null default 0 check (day_count >= 0),
  total_count integer not null default 0 check (total_count >= 0),
  best_score numeric not null default 0,
  mastered_at timestamptz,
  primary key (user_id, activity_id, target_key)
);

-- Only the server (service role) reads or writes; learners cannot reset their own quota.
alter table public.pronunciation_mastery enable row level security;
revoke all on public.pronunciation_mastery from anon, authenticated;
grant all on public.pronunciation_mastery to service_role;

-- Atomically reserves one check, so parallel requests cannot exceed the limit.
create or replace function public.claim_pronunciation_check(
  p_user uuid, p_activity uuid, p_key text, p_day date, p_first_limit integer, p_daily_limit integer
) returns table (allowed boolean, mastered boolean, used integer, day_limit integer)
language plpgsql security definer set search_path = '' as $$
declare
  r public.pronunciation_mastery%rowtype;
  v_limit integer;
  v_used integer;
begin
  insert into public.pronunciation_mastery (user_id, activity_id, target_key, first_day, last_day)
  values (p_user, p_activity, p_key, p_day, p_day)
  on conflict do nothing;

  select * into r from public.pronunciation_mastery m
  where m.user_id = p_user and m.activity_id = p_activity and m.target_key = p_key
  for update;

  v_limit := case when r.first_day = p_day then p_first_limit else p_daily_limit end;
  v_used := case when r.last_day = p_day then r.day_count else 0 end;

  if r.mastered_at is not null or v_used >= v_limit then
    return query select false, r.mastered_at is not null, v_used, v_limit;
    return;
  end if;

  update public.pronunciation_mastery m
  set last_day = p_day, day_count = v_used + 1, total_count = m.total_count + 1
  where m.user_id = p_user and m.activity_id = p_activity and m.target_key = p_key;

  return query select true, false, v_used + 1, v_limit;
end;
$$;

-- Gives a reserved check back when the speech provider returned no assessment.
create or replace function public.release_pronunciation_check(
  p_user uuid, p_activity uuid, p_key text, p_day date
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.pronunciation_mastery m
  set day_count = greatest(m.day_count - 1, 0), total_count = greatest(m.total_count - 1, 0)
  where m.user_id = p_user and m.activity_id = p_activity and m.target_key = p_key and m.last_day = p_day;

  delete from public.pronunciation_mastery m
  where m.user_id = p_user and m.activity_id = p_activity and m.target_key = p_key
    and m.total_count = 0 and m.mastered_at is null;
end;
$$;

revoke all on function public.claim_pronunciation_check(uuid, uuid, text, date, integer, integer) from public, anon, authenticated;
revoke all on function public.release_pronunciation_check(uuid, uuid, text, date) from public, anon, authenticated;
grant execute on function public.claim_pronunciation_check(uuid, uuid, text, date, integer, integer) to service_role;
grant execute on function public.release_pronunciation_check(uuid, uuid, text, date) to service_role;
