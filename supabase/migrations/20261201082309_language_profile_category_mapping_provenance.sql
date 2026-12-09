-- Keep legacy category backfills auditable without deleting historical rows.
-- Incompatible legacy rows remain preserved but are excluded from profile
-- rollups by the canonical target/skill compatibility check.
alter table public.learning_target_taxonomy
  add column if not exists mapping_source text not null default 'LEGACY_BACKFILL';

alter table public.learning_target_taxonomy
  drop constraint if exists learning_target_taxonomy_source_check;

alter table public.learning_target_taxonomy
  add constraint learning_target_taxonomy_source_check
  check (mapping_source in ('LEGACY_BACKFILL', 'MANUAL'));

create index if not exists learning_target_taxonomy_source_idx
  on public.learning_target_taxonomy(mapping_source);
