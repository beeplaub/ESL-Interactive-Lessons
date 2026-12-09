insert into public.assessment_item_targets (assessment_item_id, learning_target_id)
select ai.id, t.id
from public.assessment_items ai
join public.lesson_slide_activities a on a.id = ai.lesson_activity_id
join public.learning_targets t on (
  (a.id = '0eaead5c-da9e-4ccd-b86f-afc50374f7c5' and t.label = 'Narrative writing')
  or (a.id in (
    '09d6d1e2-3ae3-4395-a1bc-73908c1463fa',
    '2a73bb1d-b750-447a-ba04-150655d959bb',
    '35e8f361-5a1c-483c-94e7-efe4c9b6a105'
  ) and t.label = 'Paragraph writing')
  or (a.id = 'b3c91642-cef1-4aa8-8cd9-db9305e7a30a' and t.label = 'Negative present simple (doesn''t/don''t)')
)
where ai.source_type = 'LESSON_ACTIVITY_QUESTION'
  and t.status = 'ACTIVE'
  and not exists (
    select 1
    from public.assessment_item_targets existing
    where existing.assessment_item_id = ai.id
  )
on conflict (assessment_item_id, learning_target_id) do nothing;
