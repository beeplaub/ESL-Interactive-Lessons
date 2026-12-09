-- Initial controlled facets requested for the language-profile taxonomy.
-- Tags are optional filters and do not affect profile scoring until an admin
-- explicitly attaches them to a learning target.
insert into public.learning_taxonomy_tags (facet, slug, label, status)
values
  ('taxonomy', 'ipa-sounds', 'IPA sounds', 'ACTIVE'),
  ('taxonomy', 'vowel-sounds', 'Vowel sounds', 'ACTIVE'),
  ('taxonomy', 'consonant-sounds', 'Consonant sounds', 'ACTIVE'),
  ('taxonomy', 'stress', 'Stress', 'ACTIVE'),
  ('taxonomy', 'intonation', 'Intonation', 'ACTIVE'),
  ('taxonomy', 'accent', 'Accent', 'ACTIVE')
on conflict (facet, slug) do nothing;
