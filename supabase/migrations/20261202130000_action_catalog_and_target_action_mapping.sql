create table if not exists public.learning_action_components (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  definition text not null,
  evidence_mode text not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'ARCHIVED')),
  review_state text not null default 'PUBLISHED' check (review_state in ('DRAFT', 'REVIEWED', 'PUBLISHED')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_action_skill_mappings (
  action_id uuid not null references public.learning_action_components(id) on delete cascade,
  skill_id uuid not null references public.learning_skills(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (action_id, skill_id)
);

create table if not exists public.assessment_item_target_actions (
  assessment_item_id uuid not null references public.assessment_items(id) on delete cascade,
  learning_target_id uuid not null references public.learning_targets(id) on delete restrict,
  action_id uuid not null references public.learning_action_components(id) on delete restrict,
  scope_key text not null default '',
  scope_text text,
  mapping_status text not null default 'PUBLISHED' check (mapping_status in ('DRAFT', 'REVIEWED', 'PUBLISHED', 'RETIRED')),
  mapping_source text not null default 'CREATOR' check (mapping_source in ('CREATOR', 'ADMIN_REVIEW', 'IMPORT')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (assessment_item_id, learning_target_id, action_id, scope_key)
);

create index if not exists learning_action_skill_mappings_skill_idx
  on public.learning_action_skill_mappings(skill_id, action_id);

create index if not exists assessment_item_target_actions_status_idx
  on public.assessment_item_target_actions(mapping_status, assessment_item_id);

create index if not exists assessment_item_target_actions_target_idx
  on public.assessment_item_target_actions(learning_target_id, action_id, mapping_status);

alter table public.learning_action_components enable row level security;
alter table public.learning_action_skill_mappings enable row level security;
alter table public.assessment_item_target_actions enable row level security;

drop policy if exists "Active actions are readable" on public.learning_action_components;
create policy "Active actions are readable"
on public.learning_action_components for select
using ((status = 'ACTIVE' and review_state = 'PUBLISHED') or public.is_admin());

drop policy if exists "Admins manage action components" on public.learning_action_components;
create policy "Admins manage action components"
on public.learning_action_components for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Action skill mappings are readable" on public.learning_action_skill_mappings;
create policy "Action skill mappings are readable"
on public.learning_action_skill_mappings for select using (true);

drop policy if exists "Admins manage action skill mappings" on public.learning_action_skill_mappings;
create policy "Admins manage action skill mappings"
on public.learning_action_skill_mappings for all
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Published target action mappings are readable" on public.assessment_item_target_actions;
create policy "Published target action mappings are readable"
on public.assessment_item_target_actions for select
using (mapping_status = 'PUBLISHED' or public.is_admin());

drop policy if exists "Admins manage target action mappings" on public.assessment_item_target_actions;
create policy "Admins manage target action mappings"
on public.assessment_item_target_actions for all
using (public.is_admin()) with check (public.is_admin());

insert into public.learning_action_components (slug, name, definition, evidence_mode)
values
  ('identify', 'Identify', 'Select or name the correct item.', 'Selection'),
  ('distinguish', 'Distinguish', 'Tell similar items apart.', 'Discrimination'),
  ('recognize', 'Recognize', 'Show awareness of the target when encountered.', 'Recognition'),
  ('locate', 'Locate', 'Find the relevant information or feature.', 'Selection'),
  ('produce', 'Produce', 'Create the target form, sound, or response.', 'Production'),
  ('form', 'Form', 'Construct the target accurately from language resources.', 'Construction'),
  ('use', 'Use', 'Apply the target appropriately in context.', 'Application'),
  ('correct', 'Correct', 'Detect and repair an inaccurate form or use.', 'Correction'),
  ('transform', 'Transform', 'Change the target into the required form.', 'Transformation'),
  ('interpret', 'Interpret', 'Derive meaning or intent from the target.', 'Interpretation'),
  ('infer', 'Infer', 'Draw a justified meaning or conclusion.', 'Inference'),
  ('summarize', 'Summarize', 'Express the central meaning concisely.', 'Summary'),
  ('evaluate', 'Evaluate', 'Judge meaning, quality, or appropriacy using evidence.', 'Evaluation'),
  ('interact', 'Interact', 'Respond and build meaning with another speaker or writer.', 'Interaction'),
  ('organize', 'Organize', 'Structure ideas or language into a coherent whole.', 'Organization'),
  ('clarify', 'Clarify', 'Make meaning clearer for another person.', 'Interaction'),
  ('plan', 'Plan', 'Prepare content and structure before producing it.', 'Planning'),
  ('revise', 'Revise', 'Improve content, organization, or language after review.', 'Revision'),
  ('edit', 'Edit', 'Correct form, accuracy, and conventions.', 'Editing'),
  ('transfer', 'Transfer', 'Apply the target in a new context.', 'Transfer')
on conflict (slug) do update
set name = excluded.name,
    definition = excluded.definition,
    evidence_mode = excluded.evidence_mode,
    updated_at = now();

insert into public.learning_action_skill_mappings (action_id, skill_id)
select action.id, skill.id
from public.learning_action_components action
join public.learning_skills skill on skill.parent_id is null and skill.status = 'ACTIVE'
where (
  (skill.slug = 'pronunciation' and action.slug in ('identify', 'distinguish', 'produce', 'transfer'))
  or (skill.slug = 'grammar' and action.slug in ('recognize', 'form', 'use', 'correct', 'transform', 'transfer'))
  or (skill.slug = 'listening' and action.slug in ('identify', 'distinguish', 'interpret', 'infer', 'summarize'))
  or (skill.slug = 'speaking' and action.slug in ('produce', 'interact', 'organize', 'clarify', 'transfer'))
  or (skill.slug = 'reading' and action.slug in ('identify', 'locate', 'interpret', 'infer', 'evaluate'))
  or (skill.slug = 'writing' and action.slug in ('plan', 'organize', 'produce', 'revise', 'edit', 'transfer'))
)
on conflict (action_id, skill_id) do nothing;
