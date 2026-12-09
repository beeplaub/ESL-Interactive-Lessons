-- Repair the priority-course mappings using lesson activity IDs.
-- The earlier seed intentionally used a small explicit list, but six
-- pronunciation rows were keyed by assessment-item IDs and several
-- university targets use their canonical labels with descriptors.
with priority_activity_targets(activity_id, target_label) as (
  values
    ('1b29a897-43c6-46ae-b182-3b07b67e91e2'::uuid, 'Tongue-twister agility'),
    ('2b6d9c5d-43f3-4893-bbf7-9afdb528f809'::uuid, 'Focused listening'),
    ('99d1aa70-ccda-438b-9f9a-bbbb45d8a436'::uuid, 'Vowel contrast recognition'),
    ('a52b17e0-0b04-47e9-86e5-3ffa30384682'::uuid, 'Shadowing transfer'),
    ('a8b01cb3-2d03-4cbc-ab25-c940862d0a78'::uuid, 'Tongue-twister agility'),
    ('f8da0dc0-f235-45ed-af3e-d01dfd013446'::uuid, 'Vowel contrast recognition'),
    ('e2c0c6d4-97dc-4a84-a683-0ee2a1825e5a'::uuid, 'Time connectors for narrating a story (first, then, after that, finally)'),
    ('114c541b-347a-467b-b480-dcaa40beb331'::uuid, 'Time connectors for narrating a story (first, then, after that, finally)'),
    ('e3bcf2d6-29bf-4b30-9365-3f12a27c1b9b'::uuid, 'Time connectors for narrating a story (first, then, after that, finally)'),
    ('4ccc01a0-3251-4223-bc07-228a3940d5f4'::uuid, 'Giving a simple opinion (I think..., In my opinion...)'),
    ('f05d8ddc-5317-4b2e-ba21-223626930980'::uuid, 'Giving a simple opinion (I think..., In my opinion...)'),
    ('b74a6967-f610-467e-a764-9c6eb3fb316b'::uuid, 'Time connectors for narrating a story (first, then, after that, finally)')
),
resolved as (
  select ai.id as assessment_item_id, t.id as target_id, sm.skill_id
  from priority_activity_targets pat
  join public.assessment_items ai
    on ai.lesson_activity_id = pat.activity_id
   and ai.status = 'ACTIVE'
  join public.learning_targets t
    on t.label = pat.target_label
   and t.status = 'ACTIVE'
  join public.learning_target_skill_mappings sm
    on sm.learning_target_id = t.id
   and sm.is_primary = true
),
inserted_targets as (
  insert into public.assessment_item_targets (assessment_item_id, learning_target_id)
  select distinct r.assessment_item_id, r.target_id
  from resolved r
  where not exists (
    select 1
    from public.assessment_item_targets existing
    where existing.assessment_item_id = r.assessment_item_id
  )
  on conflict (assessment_item_id, learning_target_id) do nothing
  returning assessment_item_id
)
insert into public.assessment_item_skills
  (assessment_item_id, skill_id, is_primary, weight_percent)
select distinct r.assessment_item_id, r.skill_id, true, 100
from resolved r
where not exists (
  select 1
  from public.assessment_item_skills existing
  where existing.assessment_item_id = r.assessment_item_id
)
on conflict (assessment_item_id, skill_id) do nothing;
