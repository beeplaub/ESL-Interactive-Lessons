-- Distinguish safe legacy backfill from an admin-confirmed multi-skill mapping.
-- Legacy item metadata can be broad; only confirmed secondary mappings should
-- contribute to more than the target's primary skill in learner rollups.

alter table public.learning_target_skill_mappings
  add column if not exists mapping_source text not null default 'LEGACY_BACKFILL';

alter table public.learning_target_skill_mappings
  drop constraint if exists learning_target_skill_mappings_source_check;

alter table public.learning_target_skill_mappings
  add constraint learning_target_skill_mappings_source_check
  check (mapping_source in ('LEGACY_BACKFILL', 'MANUAL'));

create index if not exists learning_target_skill_mappings_source_idx
  on public.learning_target_skill_mappings(mapping_source, is_primary);
