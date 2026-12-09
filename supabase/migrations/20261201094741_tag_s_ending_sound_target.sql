insert into public.learning_target_tags (learning_target_id, tag_id)
select t.id, tag.id
from public.learning_targets t
join public.learning_taxonomy_tags tag
  on tag.slug in ('ipa-sounds', 'consonant-sounds')
 and tag.status = 'ACTIVE'
where t.status = 'ACTIVE'
  and t.label = '-s ending sounds (/s/, /z/, /ɪz/)'
on conflict (learning_target_id, tag_id) do nothing;
