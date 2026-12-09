alter table public.assessment_item_targets
  add column if not exists mapping_status text not null default 'PUBLISHED';

alter table public.assessment_item_targets
  add column if not exists mapping_source text not null default 'LEGACY_MIGRATED';

alter table public.assessment_item_targets
  add column if not exists created_by uuid references auth.users(id) on delete set null;

alter table public.assessment_item_targets
  add column if not exists updated_at timestamptz not null default now();

alter table public.assessment_item_targets
  drop constraint if exists assessment_item_targets_mapping_status_check;

alter table public.assessment_item_targets
  add constraint assessment_item_targets_mapping_status_check
  check (mapping_status in ('DRAFT', 'REVIEWED', 'PUBLISHED', 'RETIRED'));

alter table public.assessment_item_targets
  drop constraint if exists assessment_item_targets_mapping_source_check;

alter table public.assessment_item_targets
  add constraint assessment_item_targets_mapping_source_check
  check (mapping_source in ('CREATOR', 'ADMIN_REVIEW', 'IMPORT', 'LEGACY_MIGRATED'));

create index if not exists assessment_item_targets_status_idx
  on public.assessment_item_targets(mapping_status, assessment_item_id);

create index if not exists assessment_item_targets_target_status_idx
  on public.assessment_item_targets(learning_target_id, mapping_status);
