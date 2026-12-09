-- Language Profile taxonomy foundation.
-- Existing item mappings remain intact; these tables add canonical target ownership,
-- optional category nodes, and controlled tags for target-first reporting.

create table if not exists public.learning_taxonomy_nodes (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.learning_skills(id) on delete restrict,
  parent_id uuid,
  slug text not null,
  name text not null,
  description text,
  position integer not null default 1,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (skill_id, slug),
  unique (skill_id, id),
  foreign key (skill_id, parent_id)
    references public.learning_taxonomy_nodes(skill_id, id)
    on delete restrict
);

create table if not exists public.learning_target_skill_mappings (
  learning_target_id uuid not null references public.learning_targets(id) on delete cascade,
  skill_id uuid not null references public.learning_skills(id) on delete restrict,
  weight_percent numeric not null default 100 check (weight_percent > 0 and weight_percent <= 100),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (learning_target_id, skill_id)
);

create unique index if not exists learning_target_one_primary_skill_idx
  on public.learning_target_skill_mappings(learning_target_id)
  where is_primary;

create table if not exists public.learning_target_taxonomy (
  learning_target_id uuid not null references public.learning_targets(id) on delete cascade,
  taxonomy_node_id uuid not null references public.learning_taxonomy_nodes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (learning_target_id, taxonomy_node_id)
);

create table if not exists public.learning_taxonomy_tags (
  id uuid primary key default gen_random_uuid(),
  facet text not null,
  slug text not null,
  label text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (facet, slug)
);

create table if not exists public.learning_target_tags (
  learning_target_id uuid not null references public.learning_targets(id) on delete cascade,
  tag_id uuid not null references public.learning_taxonomy_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (learning_target_id, tag_id)
);

create index if not exists learning_taxonomy_nodes_skill_idx
  on public.learning_taxonomy_nodes(skill_id, position);
create index if not exists learning_target_skill_mappings_skill_idx
  on public.learning_target_skill_mappings(skill_id);
create index if not exists learning_target_taxonomy_node_idx
  on public.learning_target_taxonomy(taxonomy_node_id);
create index if not exists learning_taxonomy_tags_facet_idx
  on public.learning_taxonomy_tags(facet, status);
create index if not exists learning_target_tags_tag_idx
  on public.learning_target_tags(tag_id);

insert into public.learning_taxonomy_nodes (skill_id, slug, name, position)
select parent.id, child.slug, child.name, child.position
from public.learning_skills child
join public.learning_skills parent on parent.id = child.parent_id
where child.parent_id is not null
  and child.status = 'ACTIVE'
  and parent.status = 'ACTIVE'
on conflict (skill_id, slug) do update
set name = excluded.name,
    position = excluded.position,
    updated_at = now();

with ranked as (
  select
    item_target.learning_target_id,
    coalesce(parent_skill.id, mapped_skill.id) as skill_id,
    row_number() over (
      partition by item_target.learning_target_id
      order by item_skill.is_primary desc, mapped_skill.position, mapped_skill.id
    ) as rank_number
  from public.assessment_item_targets item_target
  join public.assessment_item_skills item_skill
    on item_skill.assessment_item_id = item_target.assessment_item_id
  join public.learning_skills mapped_skill
    on mapped_skill.id = item_skill.skill_id
   and mapped_skill.status = 'ACTIVE'
  left join public.learning_skills parent_skill
    on parent_skill.id = mapped_skill.parent_id
   and parent_skill.status = 'ACTIVE'
)
insert into public.learning_target_skill_mappings (learning_target_id, skill_id, is_primary)
select learning_target_id, skill_id, rank_number = 1
from ranked
on conflict (learning_target_id, skill_id) do nothing;

insert into public.learning_target_taxonomy (learning_target_id, taxonomy_node_id)
select distinct item_target.learning_target_id, taxonomy.id
from public.assessment_item_targets item_target
join public.assessment_item_skills item_skill
  on item_skill.assessment_item_id = item_target.assessment_item_id
join public.learning_skills child_skill
  on child_skill.id = item_skill.skill_id
 and child_skill.parent_id is not null
join public.learning_skills parent_skill
  on parent_skill.id = child_skill.parent_id
join public.learning_taxonomy_nodes taxonomy
  on taxonomy.skill_id = parent_skill.id
 and taxonomy.slug = child_skill.slug
on conflict (learning_target_id, taxonomy_node_id) do nothing;

alter table public.learning_taxonomy_nodes enable row level security;
alter table public.learning_target_skill_mappings enable row level security;
alter table public.learning_target_taxonomy enable row level security;
alter table public.learning_taxonomy_tags enable row level security;
alter table public.learning_target_tags enable row level security;

drop policy if exists "Active taxonomy nodes are readable" on public.learning_taxonomy_nodes;
create policy "Active taxonomy nodes are readable"
on public.learning_taxonomy_nodes for select
using (status = 'ACTIVE' or public.is_admin());

drop policy if exists "Admins manage taxonomy nodes" on public.learning_taxonomy_nodes;
create policy "Admins manage taxonomy nodes"
on public.learning_taxonomy_nodes for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Target skill mappings are readable" on public.learning_target_skill_mappings;
create policy "Target skill mappings are readable"
on public.learning_target_skill_mappings for select using (true);

drop policy if exists "Admins manage target skill mappings" on public.learning_target_skill_mappings;
create policy "Admins manage target skill mappings"
on public.learning_target_skill_mappings for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Target taxonomy mappings are readable" on public.learning_target_taxonomy;
create policy "Target taxonomy mappings are readable"
on public.learning_target_taxonomy for select using (true);

drop policy if exists "Admins manage target taxonomy mappings" on public.learning_target_taxonomy;
create policy "Admins manage target taxonomy mappings"
on public.learning_target_taxonomy for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Active taxonomy tags are readable" on public.learning_taxonomy_tags;
create policy "Active taxonomy tags are readable"
on public.learning_taxonomy_tags for select
using (status = 'ACTIVE' or public.is_admin());

drop policy if exists "Admins manage taxonomy tags" on public.learning_taxonomy_tags;
create policy "Admins manage taxonomy tags"
on public.learning_taxonomy_tags for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Target tags are readable" on public.learning_target_tags;
create policy "Target tags are readable"
on public.learning_target_tags for select using (true);

drop policy if exists "Admins manage target tags" on public.learning_target_tags;
create policy "Admins manage target tags"
on public.learning_target_tags for all
using (public.is_admin()) with check (public.is_admin());

grant select on public.learning_taxonomy_nodes,
  public.learning_target_skill_mappings,
  public.learning_target_taxonomy,
  public.learning_taxonomy_tags,
  public.learning_target_tags to authenticated;
