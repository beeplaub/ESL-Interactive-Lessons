insert into public.learning_target_skill_mappings
  (learning_target_id, skill_id, weight_percent, is_primary, mapping_source)
select t.id, s.id, 100, true, 'MANUAL'
from public.learning_targets t
join public.learning_skills s on s.slug = 'pronunciation' and s.status = 'ACTIVE'
where t.status = 'ACTIVE'
  and t.label = 'Breath, voice, and airflow control'
on conflict (learning_target_id, skill_id) do nothing;
