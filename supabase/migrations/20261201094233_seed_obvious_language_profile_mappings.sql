with pronunciation as (
  select id from public.learning_skills
  where slug = 'pronunciation' and status = 'ACTIVE'
),
targets as (
  select id, label
  from public.learning_targets
  where status = 'ACTIVE'
    and label in (
      'Articulator placement control',
      'Coalescence (t/d + y)',
      'Fall-Rise Intonation Tune',
      'Place Assimilation',
      'Rising Intonation Tune',
      'Vowel contrast recognition'
    )
)
insert into public.learning_target_skill_mappings
  (learning_target_id, skill_id, weight_percent, is_primary, mapping_source)
select t.id, p.id, 100, true, 'MANUAL'
from targets t cross join pronunciation p
on conflict (learning_target_id, skill_id) do nothing;

insert into public.learning_target_taxonomy
  (learning_target_id, taxonomy_node_id, mapping_source)
select t.id, n.id, 'MANUAL'
from public.learning_targets t
join public.learning_taxonomy_nodes n on n.status = 'ACTIVE'
where
  (t.label = 'Articulator placement control' and n.slug = 'pronunciation-consonant-sounds')
  or (t.label = 'Aspiration control' and n.slug = 'pronunciation-consonant-sounds')
  or (t.label = 'Coalescence (t/d + y)' and n.slug = 'pronunciation-connected-speech')
  or (t.label = 'Fall-Rise Intonation Tune' and n.slug = 'pronunciation-intonation')
  or (t.label = 'Place Assimilation' and n.slug = 'pronunciation-connected-speech')
  or (t.label = 'Rising Intonation Tune' and n.slug = 'pronunciation-intonation')
  or (t.label = 'Vowel contrast recognition' and n.slug = 'pronunciation-word-sounds')
  or (t.label = 'Paragraph writing' and n.slug = 'writing-organisation')
on conflict (learning_target_id, taxonomy_node_id) do nothing;
