/**
 * Focused contract for the additive language-profile taxonomy tables.
 * Keep this small boundary until the repository-wide Supabase types are refreshed.
 */

export type TaxonomyNodeRow = {
  id: string;
  skill_id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  status: "ACTIVE" | "ARCHIVED";
  created_at: string;
  updated_at: string;
};

export type TargetSkillMappingRow = {
  learning_target_id: string;
  skill_id: string;
  weight_percent: number;
  is_primary: boolean;
  mapping_source: "LEGACY_BACKFILL" | "MANUAL";
  created_at: string;
  updated_at: string;
};

export type TargetTaxonomyRow = {
  learning_target_id: string;
  taxonomy_node_id: string;
  mapping_source: "LEGACY_BACKFILL" | "MANUAL";
  created_at: string;
};

export type TaxonomyTagRow = {
  id: string;
  facet: string;
  slug: string;
  label: string;
  status: "ACTIVE" | "ARCHIVED";
  created_at: string;
  updated_at: string;
};

export type TargetTagRow = {
  learning_target_id: string;
  tag_id: string;
  created_at: string;
};
