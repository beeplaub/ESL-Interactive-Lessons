insert into public.learning_target_skill_mappings
  (learning_target_id, skill_id, weight_percent, is_primary, mapping_source)
select t.id, s.id, 100, true, 'MANUAL'
from public.learning_targets t
join public.learning_skills s on s.slug = 'writing' and s.status = 'ACTIVE'
where t.status = 'ACTIVE' and t.label = 'Narrative writing'
on conflict (learning_target_id, skill_id) do nothing;

insert into public.learning_target_taxonomy
  (learning_target_id, taxonomy_node_id, mapping_source)
select t.id, n.id, 'MANUAL'
from public.learning_targets t
join public.learning_taxonomy_nodes n
  on n.slug = 'writing-organisation' and n.status = 'ACTIVE'
where t.status = 'ACTIVE' and t.label = 'Narrative writing'
on conflict (learning_target_id, taxonomy_node_id) do nothing;

insert into public.learning_target_taxonomy
  (learning_target_id, taxonomy_node_id, mapping_source)
select t.id, n.id, 'MANUAL'
from public.learning_targets t
join public.learning_taxonomy_nodes n
  on n.slug = 'functional-language-appropriacy' and n.status = 'ACTIVE'
where t.status = 'ACTIVE' and t.label = 'Dialogue about a journey'
on conflict (learning_target_id, taxonomy_node_id) do nothing;
