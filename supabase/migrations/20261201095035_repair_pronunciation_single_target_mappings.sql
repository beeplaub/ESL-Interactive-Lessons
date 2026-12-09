delete from public.assessment_item_targets ait
using public.assessment_items ai,
      public.lesson_slide_activities a,
      public.learning_targets t
where ait.assessment_item_id = ai.id
  and ai.lesson_activity_id = a.id
  and ait.learning_target_id = t.id
  and a.id = '2b6d9c5d-43f3-4893-bbf7-9afdb528f809'
  and t.label = 'Vowel contrast recognition';

insert into public.assessment_item_targets (assessment_item_id, learning_target_id)
select ai.id, t.id
from public.assessment_items ai
join public.lesson_slide_activities a on a.id = ai.lesson_activity_id
join public.learning_targets t on (
  (a.id = 'a52b17e0-0b04-47e9-86e5-3ffa30384682' and t.label = 'Shadowing transfer')
  or (a.id = '1adc3be1-dade-4d65-ae76-6b8dd42fdaa4' and t.label = 'Vowel contrast recognition')
)
where ai.source_type = 'LESSON_ACTIVITY_QUESTION'
  and t.status = 'ACTIVE'
  and not exists (
    select 1
    from public.assessment_item_targets existing
    where existing.assessment_item_id = ai.id
  )
on conflict (assessment_item_id, learning_target_id) do nothing;
