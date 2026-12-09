insert into public.assessment_item_targets (assessment_item_id, learning_target_id)
select ai.id, t.id
from public.assessment_items ai
join public.lesson_slide_activities a on a.id = ai.lesson_activity_id
join public.learning_targets t on (
  (a.id = 'da5b13e7-827e-46ca-88f4-28c13b594b6a' and t.label = 'Word Stress Placement')
  or (a.id = 'a52b17e0-0b04-47e9-86e5-3ffa30384682' and t.label = 'Shadowing transfer')
  or (a.id in (
    '1adc3be1-dade-4d65-ae76-6b8dd42fdaa4',
    '2b6d9c5d-43f3-4893-bbf7-9afdb528f809',
    '99d1aa70-ccda-438b-9f9a-bbbb45d8a436',
    'f8da0dc0-f235-45ed-af3e-d01dfd013446'
  ) and t.label = 'Vowel contrast recognition')
  or (a.id in (
    '1b29a897-43c6-46ae-b182-3b07b67e91e2',
    'a8b01cb3-2d03-4cbc-ab25-c940862d0a78'
  ) and t.label = 'Tongue-twister agility')
)
where ai.source_type = 'LESSON_ACTIVITY_QUESTION'
  and t.status = 'ACTIVE'
  and not exists (
    select 1
    from public.assessment_item_targets existing
    where existing.assessment_item_id = ai.id
  )
on conflict (assessment_item_id, learning_target_id) do nothing;
