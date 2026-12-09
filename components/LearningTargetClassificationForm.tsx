"use client";

import { useState } from "react";
import { saveLearningTargetClassification } from "@/app/admin/obe/actions";
import { ObeActionForm } from "@/components/ObeActionForm";

type Target = { id: string; label: string };
type Skill = { id: string; name: string };
type Category = { id: string; skill_id: string; name: string };
type Tag = { id: string; facet: string; label: string };
type ExistingSkillMapping = { learning_target_id: string; skill_id: string; is_primary: boolean };
type ExistingCategoryMapping = { learning_target_id: string; taxonomy_node_id: string };
type ExistingTagMapping = { learning_target_id: string; tag_id: string };

export function LearningTargetClassificationForm({
  targets,
  skills,
  categories,
  tags,
  skillMappings,
  categoryMappings,
  tagMappings,
}: {
  targets: Target[];
  skills: Skill[];
  categories: Category[];
  tags: Tag[];
  skillMappings: ExistingSkillMapping[];
  categoryMappings: ExistingCategoryMapping[];
  tagMappings: ExistingTagMapping[];
}) {
  const [targetId, setTargetId] = useState(targets[0]?.id ?? "");
  const [primarySkillId, setPrimarySkillId] = useState(() => primaryFor(targets[0]?.id, skillMappings));
  const [selectedSkillIds, setSelectedSkillIds] = useState(() => skillsFor(targets[0]?.id, skillMappings));
  const [selectedCategoryIds, setSelectedCategoryIds] = useState(() => categoriesFor(targets[0]?.id, categoryMappings));
  const [selectedTagIds, setSelectedTagIds] = useState(() => tagsFor(targets[0]?.id, tagMappings));

  function selectTarget(nextTargetId: string) {
    setTargetId(nextTargetId);
    const nextPrimary = primaryFor(nextTargetId, skillMappings);
    setPrimarySkillId(nextPrimary);
    setSelectedSkillIds(skillsFor(nextTargetId, skillMappings));
    setSelectedCategoryIds(categoriesFor(nextTargetId, categoryMappings));
    setSelectedTagIds(tagsFor(nextTargetId, tagMappings));
  }

  function toggleSkill(skillId: string, checked: boolean) {
    setSelectedSkillIds((current) => {
      const next = new Set(current);
      if (checked || skillId === primarySkillId) next.add(skillId);
      else next.delete(skillId);
      return [...next];
    });
  }

  function choosePrimary(skillId: string) {
    setPrimarySkillId(skillId);
    setSelectedSkillIds((current) => [...new Set([...current, skillId])]);
  }

  const visibleCategories = categories.filter((category) => selectedSkillIds.includes(category.skill_id));

  return (
    <ObeActionForm action={saveLearningTargetClassification} successMessage="Target classification saved." className="grid gap-3">
      <label className="text-sm font-medium text-[var(--br-text-muted)]">
        Target
        <select name="targetId" required value={targetId} onChange={(event) => selectTarget(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2">
          {targets.map((target) => <option key={target.id} value={target.id}>{target.label}</option>)}
        </select>
      </label>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-[var(--br-text-muted)]">Skills</legend>
        {skills.map((skill) => (
          <label key={skill.id} className="flex items-center gap-2 text-xs text-[var(--br-text-muted)]">
            <input type="radio" name="primarySkillId" value={skill.id} checked={primarySkillId === skill.id} onChange={() => choosePrimary(skill.id)} required />
            <span>Primary: {skill.name}</span>
            <input type="checkbox" name="skillIds" value={skill.id} checked={selectedSkillIds.includes(skill.id)} onChange={(event) => toggleSkill(skill.id, event.target.checked)} className="ml-auto" aria-label={`Also map to ${skill.name}`} />
          </label>
        ))}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-[var(--br-text-muted)]">Categories for selected skills</legend>
        {visibleCategories.length ? visibleCategories.map((category) => (
          <label key={category.id} className="flex items-center gap-2 text-xs text-[var(--br-text-muted)]">
            <input type="checkbox" name="categoryIds" value={category.id} checked={selectedCategoryIds.includes(category.id)} onChange={(event) => setSelectedCategoryIds((current) => event.target.checked ? [...new Set([...current, category.id])] : current.filter((id) => id !== category.id))} />
            {category.name}
          </label>
        )) : <p className="text-xs text-[var(--br-text-muted)]">Select a skill with available categories.</p>}
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium text-[var(--br-text-muted)]">Tags</legend>
        {tags.map((tag) => (
          <label key={tag.id} className="flex items-center gap-2 text-xs text-[var(--br-text-muted)]">
            <input type="checkbox" name="tagIds" value={tag.id} checked={selectedTagIds.includes(tag.id)} onChange={(event) => setSelectedTagIds((current) => event.target.checked ? [...new Set([...current, tag.id])] : current.filter((id) => id !== tag.id))} />
            {tag.facet}: {tag.label}
          </label>
        ))}
      </fieldset>
      <button className="rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-on-dark">Save classification</button>
    </ObeActionForm>
  );
}

function primaryFor(targetId: string | undefined, mappings: ExistingSkillMapping[]) {
  return mappings.find((mapping) => mapping.learning_target_id === targetId && mapping.is_primary)?.skill_id ?? "";
}

function skillsFor(targetId: string | undefined, mappings: ExistingSkillMapping[]) {
  return mappings.filter((mapping) => mapping.learning_target_id === targetId).map((mapping) => mapping.skill_id);
}

function categoriesFor(targetId: string | undefined, mappings: ExistingCategoryMapping[]) {
  return mappings.filter((mapping) => mapping.learning_target_id === targetId).map((mapping) => mapping.taxonomy_node_id);
}

function tagsFor(targetId: string | undefined, mappings: ExistingTagMapping[]) {
  return mappings.filter((mapping) => mapping.learning_target_id === targetId).map((mapping) => mapping.tag_id);
}
