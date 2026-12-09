insert into public.assessment_item_target_migration_ledger (
  assessment_item_id,
  decision_status,
  target_snapshot,
  notes,
  updated_at
)
select
  ai.id,
  'MIGRATED',
  jsonb_agg(distinct ait.learning_target_id order by ait.learning_target_id),
  'Baseline canonical mapping recorded during migration audit.',
  now()
from public.assessment_items ai
join public.assessment_item_targets ait
  on ait.assessment_item_id = ai.id
 and ait.mapping_status = 'PUBLISHED'
join public.learning_targets lt
  on lt.id = ait.learning_target_id
 and lt.status = 'ACTIVE'
 and lt.review_state = 'PUBLISHED'
where ai.status = 'ACTIVE'
group by ai.id
on conflict (assessment_item_id) do nothing;
