-- Canonical target lifecycle. Existing rows remain published so the
-- migration does not change current scoring or mappings.
alter table public.learning_targets
  add column if not exists review_state text not null default 'PUBLISHED';

alter table public.learning_targets
  drop constraint if exists learning_targets_review_state_check;

alter table public.learning_targets
  add constraint learning_targets_review_state_check
  check (review_state in ('DRAFT', 'REVIEWED', 'PUBLISHED'));

create index if not exists learning_targets_status_review_state_idx
  on public.learning_targets(status, review_state);
