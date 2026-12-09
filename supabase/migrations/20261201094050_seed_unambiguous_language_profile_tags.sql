insert into public.learning_target_tags (learning_target_id, tag_id)
select distinct t.id, tag.id
from public.learning_targets t
join public.learning_taxonomy_tags tag on tag.status = 'ACTIVE'
where t.status = 'ACTIVE'
  and (
    (tag.slug = 'ipa-sounds' and t.label in (
      'IPA recognition/transcription',
      'Consonant Minimal Pairs (Voicing)',
      'Voiced vs Voiceless Consonants',
      'Manner of Articulation',
      'Place of Articulation',
      'The Consonant Code Framework (Place, Manner, Voicing)',
      'Vowel contrast recognition'
    ))
    or (tag.slug = 'vowel-sounds' and t.label in ('Vowel contrast recognition'))
    or (tag.slug = 'consonant-sounds' and t.label in (
      'Consonant Minimal Pairs (Voicing)',
      'Voiced vs Voiceless Consonants',
      'Manner of Articulation',
      'Place of Articulation',
      'The Consonant Code Framework (Place, Manner, Voicing)',
      'Articulator placement control',
      'Aspiration control',
      'Breath, voice, and airflow control',
      'Place Assimilation'
    ))
    or (tag.slug = 'stress' and t.label in (
      'Noun-Verb Stress Shift',
      'Stress-Timed Sentence Rhythm',
      'Syllable Counting',
      'Word Stress Placement'
    ))
    or (tag.slug = 'intonation' and t.label in (
      'Fall-Rise Intonation Tune',
      'Falling Intonation Tune',
      'Intonation for Attitude and Emotion',
      'Rising Intonation Tune'
    ))
    or (tag.slug = 'accent' and t.label = 'Accent variation awareness')
  )
on conflict (learning_target_id, tag_id) do nothing;
