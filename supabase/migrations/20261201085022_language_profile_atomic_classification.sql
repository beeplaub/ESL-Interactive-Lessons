-- Keep a target's canonical classification consistent across skill, category,
-- and tag mappings. The server action validates the admin before calling this
-- service-role-only function; the function keeps the replacement atomic.
create or replace function public.save_learning_target_classification(
  p_target_id uuid,
  p_primary_skill_id uuid,
  p_skill_ids uuid[] default '{}'::uuid[],
  p_category_ids uuid[] default '{}'::uuid[],
  p_tag_ids uuid[] default '{}'::uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_skill_ids uuid[];
begin
  if p_target_id is null or p_primary_skill_id is null then
    raise exception 'A target and primary skill are required.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.learning_targets
    where id = p_target_id and status = 'ACTIVE'
  ) then
    raise exception 'Choose an active learning target.' using errcode = '22023';
  end if;

  selected_skill_ids := array(
    select distinct skill_id
    from unnest(coalesce(p_skill_ids, '{}'::uuid[]) || array[p_primary_skill_id]) as skill_id
    where skill_id is not null
  );

  if not (p_primary_skill_id = any(selected_skill_ids)) then
    raise exception 'The primary skill must be part of the selected skills.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.learning_skills skill
    where skill.id = any(selected_skill_ids)
      and (skill.status <> 'ACTIVE' or skill.parent_id is not null)
  ) or (
    select count(*) from public.learning_skills skill where skill.id = any(selected_skill_ids)
  ) <> coalesce(array_length(selected_skill_ids, 1), 0) then
    raise exception 'Choose only active top-level skills.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_category_ids, '{}'::uuid[])) as selected(category_id)
    left join public.learning_taxonomy_nodes node on node.id = selected.category_id
    where node.id is null
      or node.status <> 'ACTIVE'
      or not (node.skill_id = any(selected_skill_ids))
  ) then
    raise exception 'Each category must belong to a selected active skill.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as selected(tag_id)
    left join public.learning_taxonomy_tags tag on tag.id = selected.tag_id
    where tag.id is null or tag.status <> 'ACTIVE'
  ) then
    raise exception 'One or more selected tags are inactive or missing.' using errcode = '22023';
  end if;

  delete from public.learning_target_skill_mappings where learning_target_id = p_target_id;
  insert into public.learning_target_skill_mappings (
    learning_target_id, skill_id, weight_percent, is_primary, mapping_source
  )
  select
    p_target_id,
    skill_id,
    case when skill_id = p_primary_skill_id then 100
         else greatest(1, round(100.0 / array_length(selected_skill_ids, 1))) end,
    skill_id = p_primary_skill_id,
    'MANUAL'
  from unnest(selected_skill_ids) as selected(skill_id);

  delete from public.learning_target_taxonomy where learning_target_id = p_target_id;
  insert into public.learning_target_taxonomy (learning_target_id, taxonomy_node_id, mapping_source)
  select p_target_id, category_id, 'MANUAL'
  from unnest(coalesce(p_category_ids, '{}'::uuid[])) as selected(category_id)
  on conflict (learning_target_id, taxonomy_node_id) do nothing;

  delete from public.learning_target_tags where learning_target_id = p_target_id;
  insert into public.learning_target_tags (learning_target_id, tag_id)
  select p_target_id, tag_id
  from unnest(coalesce(p_tag_ids, '{}'::uuid[])) as selected(tag_id)
  on conflict (learning_target_id, tag_id) do nothing;
end;
$$;

revoke all on function public.save_learning_target_classification(uuid, uuid, uuid[], uuid[], uuid[]) from public;
grant execute on function public.save_learning_target_classification(uuid, uuid, uuid[], uuid[], uuid[]) to service_role;
