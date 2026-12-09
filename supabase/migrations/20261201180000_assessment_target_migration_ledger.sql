create table if not exists public.assessment_item_target_migration_ledger (
  assessment_item_id uuid primary key references public.assessment_items(id) on delete cascade,
  decision_status text not null default 'PENDING',
  legacy_skill_snapshot jsonb not null default '[]'::jsonb,
  target_snapshot jsonb not null default '[]'::jsonb,
  notes text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessment_item_target_migration_ledger_status_check
    check (decision_status in ('PENDING', 'MIGRATED', 'DEFERRED'))
);

create index if not exists assessment_item_target_migration_ledger_status_idx
  on public.assessment_item_target_migration_ledger(decision_status, updated_at desc);

alter table public.assessment_item_target_migration_ledger enable row level security;

drop policy if exists "Admins manage assessment target migration ledger"
  on public.assessment_item_target_migration_ledger;
create policy "Admins manage assessment target migration ledger"
on public.assessment_item_target_migration_ledger for all
using (public.is_admin()) with check (public.is_admin());

insert into public.assessment_item_target_migration_ledger (assessment_item_id, legacy_skill_snapshot)
select
  ai.id,
  coalesce(
    jsonb_agg(distinct jsonb_build_object('skill_id', ais.skill_id, 'is_primary', ais.is_primary))
      filter (where ais.skill_id is not null),
    '[]'::jsonb
  )
from public.assessment_items ai
left join public.assessment_item_skills ais on ais.assessment_item_id = ai.id
where ai.status = 'ACTIVE'
  and not exists (
    select 1
    from public.assessment_item_targets ait
    join public.learning_targets lt
      on lt.id = ait.learning_target_id
     and lt.status = 'ACTIVE'
     and lt.review_state = 'PUBLISHED'
    where ait.assessment_item_id = ai.id
      and ait.mapping_status = 'PUBLISHED'
  )
group by ai.id
on conflict (assessment_item_id) do nothing;
