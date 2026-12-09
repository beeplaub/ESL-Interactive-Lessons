-- Priority course mapping for the first learner-profile rollout.
-- The mapping is explicit and source-linked so it can be audited or revised
-- without changing the profile calculation contract.
with priority_activity_targets(activity_id, target_label) as (
  values
    ('12f1a89a-75cd-43e4-a921-36c220d3caf3'::uuid, 'Breath, voice, and airflow control'),
    ('6e8ffabe-7c17-46a2-91df-6a7934adabce'::uuid, 'Tongue-twister agility'),
    ('0fa90ec3-5e7e-490c-98b6-0bc0d2ee19c0'::uuid, 'Vowel contrast recognition'),
    ('3113be28-53d4-48f7-93ad-a46cab5fac19'::uuid, 'Vowel contrast recognition'),
    ('5ac66e84-5abd-4a44-a01a-b74ef8606e5f'::uuid, 'Shadowing transfer'),
    ('9e84e9de-278f-4ac7-b15c-70448d8eaf10'::uuid, 'Tongue-twister agility'),
    ('e2c0c6d4-97dc-4a84-a683-0ee2a1825e5a'::uuid, 'Time connectors for narrating a story'),
    ('4e826805-8e00-4a13-b2ff-aed943b5a9a2'::uuid, 'Information transfer from a passage'),
    ('114c541b-347a-467b-b480-dcaa40beb331'::uuid, 'Time connectors for narrating a story'),
    ('e3bcf2d6-29bf-4b30-9365-3f12a27c1b9b'::uuid, 'Time connectors for narrating a story'),
    ('5e0a8912-10c1-4e2a-ab28-7895826996bf'::uuid, 'Information transfer from a passage'),
    ('fd5866b3-c589-4ef0-a7dd-4e24004d5492'::uuid, 'Information transfer from a passage'),
    ('09d6d1e2-3ae3-4395-a1bc-73908c1463fa'::uuid, 'Paragraph writing'),
    ('10953663-dd93-4e00-99f7-76b6e340eca6'::uuid, 'Greetings and introductions'),
    ('ec01a92b-2c5d-4944-b6f6-99e3d9ced87f'::uuid, 'Greetings and introductions'),
    ('86679fce-bed4-40f0-bfb8-d757ea5b2a12'::uuid, 'Information transfer from a passage'),
    ('4ccc01a0-3251-4223-bc07-228a3940d5f4'::uuid, 'Giving a simple opinion'),
    ('5889683c-62ea-4b1d-b4a5-d28aa6f38670'::uuid, 'Greetings and introductions'),
    ('840b7c31-55a5-46e8-a35d-11c8469d3dd7'::uuid, 'Greetings and introductions'),
    ('9aa4df0b-8106-4032-81d0-ce8a52f84562'::uuid, 'Greetings and introductions'),
    ('a717f1fe-8403-4cf0-b40c-6d20beb17b90'::uuid, 'Greetings and introductions'),
    ('d6d5e461-59ec-4ce6-8f13-69d02e8c8781'::uuid, 'Greetings and introductions'),
    ('f05d8ddc-5317-4b2e-ba21-223626930980'::uuid, 'Giving a simple opinion'),
    ('537eadd7-1874-4d99-ab7e-a2553b1873fd'::uuid, 'Dialogue about a journey'),
    ('b74a6967-f610-467e-a764-9c6eb3fb316b'::uuid, 'Time connectors for narrating a story'),
    ('2ab669e3-62df-4962-b149-177dce6f05a1'::uuid, 'Information transfer from a passage')
),
resolved as (
  select ai.id as assessment_item_id, t.id as target_id, sm.skill_id
  from priority_activity_targets pat
  join public.assessment_items ai
    on ai.lesson_activity_id = pat.activity_id
   and ai.source_type = 'LESSON_ACTIVITY_QUESTION'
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
