export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type SlideType =
  | "INFO"
  | "MATCHING"
  | "GAP_FILL"
  | "MCQ"
  | "TRUE_FALSE"
  | "OPEN_RESPONSE"
  | "LISTENING"
  | "DISCUSSION"
  | "WRITING"
  | "GAME"
  | "ANSWERS"

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_credit_usage: {
        Row: {
          audio_seconds: number
          cache_hit_count: number
          credits_used: number
          feature_key: string
          input_tokens: number
          output_tokens: number
          request_count: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number
          cache_hit_count?: number
          credits_used?: number
          feature_key: string
          input_tokens?: number
          output_tokens?: number
          request_count?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          audio_seconds?: number
          cache_hit_count?: number
          credits_used?: number
          feature_key?: string
          input_tokens?: number
          output_tokens?: number
          request_count?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_credit_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_daily_credit_balances: {
        Row: {
          credits_reserved: number
          credits_used: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          credits_reserved?: number
          credits_used?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          credits_reserved?: number
          credits_used?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_daily_credit_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_feature_flags: {
        Row: {
          allowed_roles: string[]
          created_at: string
          enabled: boolean
          feature_key: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_roles?: string[]
          created_at?: string
          enabled?: boolean
          feature_key: string
          id?: string
          updated_at?: string
        }
        Update: {
          allowed_roles?: string[]
          created_at?: string
          enabled?: boolean
          feature_key?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_generation_locks: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          owner_token: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          owner_token: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          owner_token?: string
        }
        Relationships: []
      }
      ai_generations: {
        Row: {
          cache_hit: boolean
          cache_key: string | null
          cached_tokens: number | null
          cefr_level: string | null
          completed_at: string | null
          created_at: string
          error_message: string | null
          estimated_cost_usd: number | null
          feature_key: string
          id: string
          input_tokens: number | null
          latency_ms: number | null
          model_used: string
          output_tokens: number | null
          prompt_raw: string | null
          prompt_version: string | null
          provider: string
          response_preview: string | null
          retry_count: number
          status: string
          token_estimate: number | null
          user_id: string | null
          user_role: string
        }
        ComputedFields: never
        Insert: {
          cache_hit?: boolean
          cache_key?: string | null
          cached_tokens?: number | null
          cefr_level?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          estimated_cost_usd?: number | null
          feature_key: string
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          model_used: string
          output_tokens?: number | null
          prompt_raw?: string | null
          prompt_version?: string | null
          provider?: string
          response_preview?: string | null
          retry_count?: number
          status?: string
          token_estimate?: number | null
          user_id?: string | null
          user_role: string
        }
        Update: {
          cache_hit?: boolean
          cache_key?: string | null
          cached_tokens?: number | null
          cefr_level?: string | null
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          estimated_cost_usd?: number | null
          feature_key?: string
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          model_used?: string
          output_tokens?: number | null
          prompt_raw?: string | null
          prompt_version?: string | null
          provider?: string
          response_preview?: string | null
          retry_count?: number
          status?: string
          token_estimate?: number | null
          user_id?: string | null
          user_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_prompt_templates: {
        Row: {
          created_at: string
          id: string
          prompt_text: string
          role_description: string
          template_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          prompt_text: string
          role_description: string
          template_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          prompt_text?: string
          role_description?: string
          template_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_response_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string | null
          feature_key: string
          hit_count: number
          id: string
          input_hash: string
          last_hit_at: string | null
          model: string
          prompt_version: string
          response_json: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at?: string | null
          feature_key: string
          hit_count?: number
          id?: string
          input_hash: string
          last_hit_at?: string | null
          model: string
          prompt_version: string
          response_json: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string | null
          feature_key?: string
          hit_count?: number
          id?: string
          input_hash?: string
          last_hit_at?: string | null
          model?: string
          prompt_version?: string
          response_json?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      ai_roleplay_messages: {
        Row: {
          audio_path: string | null
          corrections: Json | null
          created_at: string
          id: string
          message_text: string
          sender: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          corrections?: Json | null
          created_at?: string
          id?: string
          message_text: string
          sender: string
          session_id: string
        }
        Update: {
          audio_path?: string | null
          corrections?: Json | null
          created_at?: string
          id?: string
          message_text?: string
          sender?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_roleplay_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_roleplay_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_roleplay_sessions: {
        Row: {
          cefr_level: string
          created_at: string
          id: string
          lesson_activity_id: string
          scenario_context: string
          scorecard: Json | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cefr_level: string
          created_at?: string
          id?: string
          lesson_activity_id: string
          scenario_context: string
          scorecard?: Json | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cefr_level?: string
          created_at?: string
          id?: string
          lesson_activity_id?: string
          scenario_context?: string
          scorecard?: Json | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_roleplay_sessions_lesson_activity_id_fkey"
            columns: ["lesson_activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_roleplay_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_roleplay_voice_recordings: {
        Row: {
          activity_id: string
          created_at: string
          deleted_at: string | null
          duration_seconds: number
          expires_at: string
          file_size: number | null
          id: string
          mime_type: string | null
          session_id: string
          storage_bucket: string
          storage_path: string
          storage_provider: string
          transcript: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number
          expires_at: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          session_id: string
          storage_bucket: string
          storage_path: string
          storage_provider?: string
          transcript?: string | null
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number
          expires_at?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          session_id?: string
          storage_bucket?: string
          storage_path?: string
          storage_provider?: string
          transcript?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_roleplay_voice_recordings_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_roleplay_voice_recordings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_roleplay_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_roleplay_voice_recordings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_saved_drafts: {
        Row: {
          created_at: string
          creator_id: string
          draft_content: NonNullable<Json>
          draft_metadata: NonNullable<Json>
          draft_type: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          draft_content?: NonNullable<Json>
          draft_metadata?: NonNullable<Json>
          draft_type: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          draft_content?: NonNullable<Json>
          draft_metadata?: NonNullable<Json>
          draft_type?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_saved_drafts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tutor_grants: {
        Row: {
          course_id: string | null
          created_at: string
          created_by: string
          daily_minutes_limit: number | null
          engine: string
          id: string
          is_active: boolean
          learner_id: string | null
          max_session_minutes: number
          scope_type: string
          total_minutes_limit: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          created_by: string
          daily_minutes_limit?: number | null
          engine: string
          id?: string
          is_active?: boolean
          learner_id?: string | null
          max_session_minutes: number
          scope_type: string
          total_minutes_limit?: number | null
          updated_at?: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          created_by?: string
          daily_minutes_limit?: number | null
          engine?: string
          id?: string
          is_active?: boolean
          learner_id?: string | null
          max_session_minutes?: number
          scope_type?: string
          total_minutes_limit?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tutor_grants_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_tutor_grants_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_tutor_grants_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tutor_sessions: {
        Row: {
          allocated_minutes: number
          day_bucket: string
          ended_at: string | null
          engine: string
          expires_at: string
          grant_id: string
          id: string
          started_at: string
          status: string
          token_issued_at: string | null
          used_minutes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_minutes: number
          day_bucket?: string
          ended_at?: string | null
          engine: string
          expires_at: string
          grant_id: string
          id?: string
          started_at?: string
          status?: string
          token_issued_at?: string | null
          used_minutes?: number | null
          user_id: string
        }
        Update: {
          allocated_minutes?: number
          day_bucket?: string
          ended_at?: string | null
          engine?: string
          expires_at?: string
          grant_id?: string
          id?: string
          started_at?: string
          status?: string
          token_issued_at?: string | null
          used_minutes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tutor_sessions_grant_id_fkey"
            columns: ["grant_id"]
            isOneToOne: false
            referencedRelation: "ai_tutor_grants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_tutor_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_events: {
        Row: {
          estimated_tokens: number
          feature_key: string
          id: string
          request_count: number
          request_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          estimated_tokens?: number
          feature_key: string
          id?: string
          request_count?: number
          request_date?: string
          user_id: string
        }
        Update: {
          estimated_tokens?: number
          feature_key?: string
          id?: string
          request_count?: number
          request_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_voiceover_generations: {
        Row: {
          created_at: string
          creator_id: string
          duration_seconds: number | null
          expires_at: string | null
          file_size: number
          id: string
          language_code: string
          media_asset_id: string | null
          mime_type: string
          model_used: string
          pace: string
          public_url: string
          request_hash: string
          saved_at: string | null
          script: string
          status: string
          storage_bucket: string
          storage_path: string
          storage_provider: string
          style: string
          title: string | null
          updated_at: string
          voice_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          duration_seconds?: number | null
          expires_at?: string | null
          file_size?: number
          id?: string
          language_code?: string
          media_asset_id?: string | null
          mime_type?: string
          model_used: string
          pace?: string
          public_url: string
          request_hash: string
          saved_at?: string | null
          script: string
          status?: string
          storage_bucket: string
          storage_path: string
          storage_provider: string
          style?: string
          title?: string | null
          updated_at?: string
          voice_name: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          duration_seconds?: number | null
          expires_at?: string | null
          file_size?: number
          id?: string
          language_code?: string
          media_asset_id?: string | null
          mime_type?: string
          model_used?: string
          pace?: string
          public_url?: string
          request_hash?: string
          saved_at?: string | null
          script?: string
          status?: string
          storage_bucket?: string
          storage_path?: string
          storage_provider?: string
          style?: string
          title?: string | null
          updated_at?: string
          voice_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_voiceover_generations_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_voiceover_generations_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_attempts: {
        Row: {
          attempt_number: number
          completed_at: string
          course_item_id: string | null
          created_at: string
          finalized_at: string | null
          grading_source: string
          grading_version: number
          id: string
          legacy_quiz_attempt_id: string | null
          lesson_activity_id: string | null
          maximum_score: number
          quiz_id: string | null
          score: number
          score_percent: number | null
          source_deleted_at: string | null
          source_key_snapshot: string | null
          source_label_snapshot: string | null
          source_type: string
          status: string
          submission_key: string | null
          submitted_at: string
          time_taken_seconds: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_number?: number
          completed_at?: string
          course_item_id?: string | null
          created_at?: string
          finalized_at?: string | null
          grading_source?: string
          grading_version?: number
          id?: string
          legacy_quiz_attempt_id?: string | null
          lesson_activity_id?: string | null
          maximum_score?: number
          quiz_id?: string | null
          score?: number
          score_percent?: number | null
          source_deleted_at?: string | null
          source_key_snapshot?: string | null
          source_label_snapshot?: string | null
          source_type: string
          status?: string
          submission_key?: string | null
          submitted_at?: string
          time_taken_seconds?: number | null
          user_id: string
        }
        Update: {
          attempt_number?: number
          completed_at?: string
          course_item_id?: string | null
          created_at?: string
          finalized_at?: string | null
          grading_source?: string
          grading_version?: number
          id?: string
          legacy_quiz_attempt_id?: string | null
          lesson_activity_id?: string | null
          maximum_score?: number
          quiz_id?: string | null
          score?: number
          score_percent?: number | null
          source_deleted_at?: string | null
          source_key_snapshot?: string | null
          source_label_snapshot?: string | null
          source_type?: string
          status?: string
          submission_key?: string | null
          submitted_at?: string
          time_taken_seconds?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_course_item_id_fkey"
            columns: ["course_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attempts_legacy_quiz_attempt_id_fkey"
            columns: ["legacy_quiz_attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attempts_lesson_activity_id_fkey"
            columns: ["lesson_activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_item_course_outcomes: {
        Row: {
          assessment_item_id: string
          contribution_weight: number
          course_item_id: string
          course_outcome_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_item_id: string
          contribution_weight?: number
          course_item_id: string
          course_outcome_id: string
          created_at?: string
        }
        Update: {
          assessment_item_id?: string
          contribution_weight?: number
          course_item_id?: string
          course_outcome_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_item_course_outcomes_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: false
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_item_course_outcomes_course_item_id_fkey"
            columns: ["course_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_item_course_outcomes_course_outcome_id_fkey"
            columns: ["course_outcome_id"]
            isOneToOne: false
            referencedRelation: "course_outcomes"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_item_skills: {
        Row: {
          assessment_item_id: string
          created_at: string
          is_primary: boolean
          skill_id: string
          weight_percent: number
        }
        ComputedFields: never
        Insert: {
          assessment_item_id: string
          created_at?: string
          is_primary?: boolean
          skill_id: string
          weight_percent?: number
        }
        Update: {
          assessment_item_id?: string
          created_at?: string
          is_primary?: boolean
          skill_id?: string
          weight_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_item_skills_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: false
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_item_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "learning_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_item_targets: {
        Row: {
          assessment_item_id: string
          created_at: string
          created_by: string | null
          learning_target_id: string
          mapping_source: string
          mapping_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_item_id: string
          created_at?: string
          created_by?: string | null
          learning_target_id: string
          mapping_source?: string
          mapping_status?: string
          updated_at?: string
        }
        Update: {
          assessment_item_id?: string
          created_at?: string
          created_by?: string | null
          learning_target_id?: string
          mapping_source?: string
          mapping_status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_item_targets_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: false
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_item_targets_learning_target_id_fkey"
            columns: ["learning_target_id"]
            isOneToOne: false
            referencedRelation: "learning_targets"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_item_target_migration_ledger: {
        Row: {
          assessment_item_id: string
          created_at: string
          decision_status: string
          legacy_skill_snapshot: Json
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          target_snapshot: Json
          updated_at: string
        }
        Insert: {
          assessment_item_id: string
          created_at?: string
          decision_status?: string
          legacy_skill_snapshot?: Json
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          target_snapshot?: Json
          updated_at?: string
        }
        Update: {
          assessment_item_id?: string
          created_at?: string
          decision_status?: string
          legacy_skill_snapshot?: Json
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          target_snapshot?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_item_target_migration_ledger_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: true
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_item_versions: {
        Row: {
          assessment_item_id: string
          content_snapshot: NonNullable<Json>
          created_at: string
          id: string
          mapping_snapshot: NonNullable<Json>
          scoring_snapshot: NonNullable<Json>
          version_number: number
        }
        ComputedFields: never
        Insert: {
          assessment_item_id: string
          content_snapshot?: NonNullable<Json>
          created_at?: string
          id?: string
          mapping_snapshot?: NonNullable<Json>
          scoring_snapshot?: NonNullable<Json>
          version_number: number
        }
        Update: {
          assessment_item_id?: string
          content_snapshot?: NonNullable<Json>
          created_at?: string
          id?: string
          mapping_snapshot?: NonNullable<Json>
          scoring_snapshot?: NonNullable<Json>
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "assessment_item_versions_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: false
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_items: {
        Row: {
          analytical_weight: number
          created_at: string
          id: string
          lesson_activity_id: string | null
          lesson_outcome_id: string | null
          max_points: number
          prompt_snapshot: string | null
          quiz_question_id: string | null
          source_deleted_at: string | null
          source_item_key: string
          source_key_snapshot: string | null
          source_label_snapshot: string | null
          source_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analytical_weight?: number
          created_at?: string
          id?: string
          lesson_activity_id?: string | null
          lesson_outcome_id?: string | null
          max_points?: number
          prompt_snapshot?: string | null
          quiz_question_id?: string | null
          source_deleted_at?: string | null
          source_item_key: string
          source_key_snapshot?: string | null
          source_label_snapshot?: string | null
          source_type: string
          status?: string
          updated_at?: string
        }
        Update: {
          analytical_weight?: number
          created_at?: string
          id?: string
          lesson_activity_id?: string | null
          lesson_outcome_id?: string | null
          max_points?: number
          prompt_snapshot?: string | null
          quiz_question_id?: string | null
          source_deleted_at?: string | null
          source_item_key?: string
          source_key_snapshot?: string | null
          source_label_snapshot?: string | null
          source_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_items_lesson_activity_id_fkey"
            columns: ["lesson_activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_items_lesson_outcome_id_fkey"
            columns: ["lesson_outcome_id"]
            isOneToOne: false
            referencedRelation: "lesson_outcomes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_items_quiz_question_id_fkey"
            columns: ["quiz_question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_responses: {
        Row: {
          assessment_item_id: string
          assessment_item_version_id: string | null
          attempt_id: string
          earned_points: number
          feedback: string | null
          finalized_at: string | null
          grading_source: string
          grading_status: string
          id: string
          is_correct: boolean | null
          item_snapshot: Json | null
          mapping_snapshot: Json | null
          maximum_points: number
          response_data: Json | null
          rubric_data: Json | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_item_id: string
          assessment_item_version_id?: string | null
          attempt_id: string
          earned_points?: number
          feedback?: string | null
          finalized_at?: string | null
          grading_source?: string
          grading_status?: string
          id?: string
          is_correct?: boolean | null
          item_snapshot?: Json | null
          mapping_snapshot?: Json | null
          maximum_points?: number
          response_data?: Json | null
          rubric_data?: Json | null
          submitted_at?: string
        }
        Update: {
          assessment_item_id?: string
          assessment_item_version_id?: string | null
          attempt_id?: string
          earned_points?: number
          feedback?: string | null
          finalized_at?: string | null
          grading_source?: string
          grading_status?: string
          id?: string
          is_correct?: boolean | null
          item_snapshot?: Json | null
          mapping_snapshot?: Json | null
          maximum_points?: number
          response_data?: Json | null
          rubric_data?: Json | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_responses_assessment_item_id_fkey"
            columns: ["assessment_item_id"]
            isOneToOne: false
            referencedRelation: "assessment_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_responses_assessment_item_version_id_fkey"
            columns: ["assessment_item_version_id"]
            isOneToOne: false
            referencedRelation: "assessment_item_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_responses_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "assessment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_authors: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          headline: string | null
          is_public: boolean
          linkedin_url: string | null
          slug: string | null
          updated_at: string
          user_id: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          headline?: string | null
          is_public?: boolean
          linkedin_url?: string | null
          slug?: string | null
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          headline?: string | null
          is_public?: boolean
          linkedin_url?: string | null
          slug?: string | null
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_authors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_categories: {
        Row: {
          color: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          position: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          position?: number
          slug: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          position?: number
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_editor_members: {
        Row: {
          created_at: string
          granted_by: string | null
          is_active: boolean
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          is_active?: boolean
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          is_active?: boolean
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_editor_members_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_editor_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_editorial_comments: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          post_id: string
          resolved_at: string | null
          resolved_by: string | null
          revision_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by: string
          id?: string
          post_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          revision_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          post_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          revision_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_editorial_comments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_editorial_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_editorial_comments_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_editorial_comments_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "blog_post_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_categories: {
        Row: {
          category_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          post_id: string
        }
        Update: {
          category_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_categories_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_daily_metrics: {
        Row: {
          created_at: string
          metric_date: string
          post_id: string
          unique_visitors: number
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          metric_date: string
          post_id: string
          unique_visitors?: number
          updated_at?: string
          views?: number
        }
        Update: {
          created_at?: string
          metric_date?: string
          post_id?: string
          unique_visitors?: number
          updated_at?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_daily_metrics_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_media: {
        Row: {
          alt_text: string | null
          caption: string | null
          created_at: string
          credit: string | null
          media_asset_id: string
          position: number
          post_id: string
          source_url: string | null
          usage: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          credit?: string | null
          media_asset_id: string
          position?: number
          post_id: string
          source_url?: string | null
          usage?: string
        }
        Update: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          credit?: string | null
          media_asset_id?: string
          position?: number
          post_id?: string
          source_url?: string | null
          usage?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_patterns: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          scope: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          scope?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          scope?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_patterns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_patterns_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_revisions: {
        Row: {
          content: NonNullable<Json>
          content_text: string
          created_at: string
          created_by: string | null
          event_type: string
          excerpt: string | null
          id: string
          metadata: NonNullable<Json>
          post_id: string
          slug: string
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          content_text?: string
          created_at?: string
          created_by?: string | null
          event_type: string
          excerpt?: string | null
          id?: string
          metadata?: NonNullable<Json>
          post_id: string
          slug: string
          title: string
          version: number
        }
        Update: {
          content?: NonNullable<Json>
          content_text?: string
          created_at?: string
          created_by?: string | null
          event_type?: string
          excerpt?: string | null
          id?: string
          metadata?: NonNullable<Json>
          post_id?: string
          slug?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_revisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_revisions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_tags: {
        Row: {
          post_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          tag_id: string
        }
        Update: {
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "blog_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_view_events: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string | null
          viewed_on: string
          visitor_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id?: string | null
          viewed_on?: string
          visitor_key: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string | null
          viewed_on?: string
          visitor_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_view_events_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_post_view_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          allow_index: boolean
          archived_at: string | null
          assigned_to: string | null
          author_id: string | null
          canonical_url: string | null
          content: NonNullable<Json>
          content_text: string
          content_version: number
          cover_asset_id: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          excerpt: string | null
          id: string
          is_commenting_enabled: boolean
          is_featured: boolean
          last_reviewed_at: string | null
          og_asset_id: string | null
          primary_category_id: string | null
          primary_keyword: string | null
          published_at: string | null
          reviewer_id: string | null
          scheduled_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          social_description: string | null
          social_title: string | null
          status: string
          title: string
          toc_enabled: boolean
          toc_include_h3: boolean
          toc_include_h4: boolean
          toc_include_h5: boolean
          toc_include_h6: boolean
          toc_title: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          allow_index?: boolean
          archived_at?: string | null
          assigned_to?: string | null
          author_id?: string | null
          canonical_url?: string | null
          content?: NonNullable<Json>
          content_text?: string
          content_version?: number
          cover_asset_id?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          excerpt?: string | null
          id?: string
          is_commenting_enabled?: boolean
          is_featured?: boolean
          last_reviewed_at?: string | null
          og_asset_id?: string | null
          primary_category_id?: string | null
          primary_keyword?: string | null
          published_at?: string | null
          reviewer_id?: string | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          social_description?: string | null
          social_title?: string | null
          status?: string
          title?: string
          toc_enabled?: boolean
          toc_include_h3?: boolean
          toc_include_h4?: boolean
          toc_include_h5?: boolean
          toc_include_h6?: boolean
          toc_title?: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          allow_index?: boolean
          archived_at?: string | null
          assigned_to?: string | null
          author_id?: string | null
          canonical_url?: string | null
          content?: NonNullable<Json>
          content_text?: string
          content_version?: number
          cover_asset_id?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          excerpt?: string | null
          id?: string
          is_commenting_enabled?: boolean
          is_featured?: boolean
          last_reviewed_at?: string | null
          og_asset_id?: string | null
          primary_category_id?: string | null
          primary_keyword?: string | null
          published_at?: string | null
          reviewer_id?: string | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          social_description?: string | null
          social_title?: string | null
          status?: string
          title?: string
          toc_enabled?: boolean
          toc_include_h3?: boolean
          toc_include_h4?: boolean
          toc_include_h5?: boolean
          toc_include_h6?: boolean
          toc_title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_cover_asset_id_fkey"
            columns: ["cover_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_og_asset_id_fkey"
            columns: ["og_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_primary_category_id_fkey"
            columns: ["primary_category_id"]
            isOneToOne: false
            referencedRelation: "blog_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_posts_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_slug_redirects: {
        Row: {
          created_at: string
          created_by: string | null
          from_slug: string
          id: string
          is_active: boolean
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_slug: string
          id?: string
          is_active?: boolean
          post_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_slug?: string
          id?: string
          is_active?: boolean
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_slug_redirects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_slug_redirects_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_tags: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_tags_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      class_assignments: {
        Row: {
          class_id: string
          course_id: string | null
          created_at: string
          created_by: string | null
          due_at: string | null
          id: string
          item_type: string
          lesson_id: string | null
          quiz_id: string | null
          required_score: number | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          class_id: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          item_type: string
          lesson_id?: string | null
          quiz_id?: string | null
          required_score?: number | null
          title?: string | null
        }
        Update: {
          class_id?: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          due_at?: string | null
          id?: string
          item_type?: string
          lesson_id?: string | null
          quiz_id?: string | null
          required_score?: number | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_assignments_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          level: string | null
          name: string
          organization_id: string | null
          status: string
          teacher_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          level?: string | null
          name: string
          organization_id?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          level?: string | null
          name?: string
          organization_id?: string | null
          status?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      community_circles: {
        Row: {
          course_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_circles_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      community_media: {
        Row: {
          bucket: string | null
          bytes: number
          created_at: string
          deleted_at: string | null
          duration_seconds: number
          id: string
          mime_type: string
          owner_id: string
          path: string | null
          post_id: string | null
          provider: string
          public_url: string | null
          reply_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          bucket?: string | null
          bytes: number
          created_at?: string
          deleted_at?: string | null
          duration_seconds: number
          id?: string
          mime_type: string
          owner_id: string
          path?: string | null
          post_id?: string | null
          provider: string
          public_url?: string | null
          reply_id?: string | null
          status?: string
        }
        Update: {
          bucket?: string | null
          bytes?: number
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number
          id?: string
          mime_type?: string
          owner_id?: string
          path?: string | null
          post_id?: string | null
          provider?: string
          public_url?: string | null
          reply_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_media_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string | null
          circle_id: string
          created_at: string
          deleted_at: string | null
          feedback_mode: string
          id: string
          lesson_id: string | null
          post_type: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string | null
          circle_id: string
          created_at?: string
          deleted_at?: string | null
          feedback_mode?: string
          id?: string
          lesson_id?: string | null
          post_type?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string | null
          circle_id?: string
          created_at?: string
          deleted_at?: string | null
          feedback_mode?: string
          id?: string
          lesson_id?: string | null
          post_type?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "community_circles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_practice_activities: {
        Row: {
          activity_type: string
          cefr_level: string | null
          circle_id: string
          created_at: string
          created_by: string
          description: string
          follow_up_prompt: string | null
          id: string
          prompt: string
          published_at: string | null
          skill: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          cefr_level?: string | null
          circle_id: string
          created_at?: string
          created_by: string
          description: string
          follow_up_prompt?: string | null
          id?: string
          prompt: string
          published_at?: string | null
          skill: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          activity_type?: string
          cefr_level?: string | null
          circle_id?: string
          created_at?: string
          created_by?: string
          description?: string
          follow_up_prompt?: string | null
          id?: string
          prompt?: string
          published_at?: string | null
          skill?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_practice_activities_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "community_circles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_practice_attempts: {
        Row: {
          activity_id: string
          completed_at: string | null
          follow_up_response_id: string | null
          id: string
          learner_id: string
          partner_id: string | null
          prompt_response_id: string | null
          second_take_response_id: string | null
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          completed_at?: string | null
          follow_up_response_id?: string | null
          id?: string
          learner_id: string
          partner_id?: string | null
          prompt_response_id?: string | null
          second_take_response_id?: string | null
          started_at?: string
          status?: string
        }
        Update: {
          activity_id?: string
          completed_at?: string | null
          follow_up_response_id?: string | null
          id?: string
          learner_id?: string
          partner_id?: string | null
          prompt_response_id?: string | null
          second_take_response_id?: string | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_practice_attempts_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "community_practice_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_practice_attempts_follow_up_response_id_fkey"
            columns: ["follow_up_response_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_practice_attempts_prompt_response_id_fkey"
            columns: ["prompt_response_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_practice_attempts_second_take_response_id_fkey"
            columns: ["second_take_response_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_preferences: {
        Row: {
          allow_voice_matching: boolean
          availability: string[]
          default_feedback_mode: string
          preferred_skills: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_voice_matching?: boolean
          availability?: string[]
          default_feedback_mode?: string
          preferred_skills?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_voice_matching?: boolean
          availability?: string[]
          default_feedback_mode?: string
          preferred_skills?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          reaction_type: string
          reply_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          reaction_type: string
          reply_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          reaction_type?: string
          reply_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reactions_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_replies: {
        Row: {
          author_id: string
          body: string | null
          created_at: string
          deleted_at: string | null
          feedback_mode: string
          id: string
          post_id: string
          reply_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          feedback_mode?: string
          id?: string
          post_id: string
          reply_type?: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string | null
          created_at?: string
          deleted_at?: string | null
          feedback_mode?: string
          id?: string
          post_id?: string
          reply_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          post_id: string | null
          reason: string
          reply_id: string | null
          reporter_id: string
          resolution: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason: string
          reply_id?: string | null
          reporter_id: string
          resolution?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          post_id?: string | null
          reason?: string
          reply_id?: string | null
          reporter_id?: string
          resolution?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reports_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "community_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      community_saves: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      content_library_items: {
        Row: {
          activity_type: string | null
          content_snapshot: NonNullable<Json>
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          item_type: string
          level: string | null
          organization_id: string | null
          skill: string | null
          source_id: string | null
          source_metadata: NonNullable<Json>
          source_parent_id: string | null
          source_title: string | null
          source_type: string
          title: string
          topic: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string | null
          content_snapshot: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          item_type: string
          level?: string | null
          organization_id?: string | null
          skill?: string | null
          source_id?: string | null
          source_metadata?: NonNullable<Json>
          source_parent_id?: string | null
          source_title?: string | null
          source_type: string
          title: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          activity_type?: string | null
          content_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          item_type?: string
          level?: string | null
          organization_id?: string | null
          skill?: string | null
          source_id?: string | null
          source_metadata?: NonNullable<Json>
          source_parent_id?: string | null
          source_title?: string | null
          source_type?: string
          title?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_library_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      content_reuse_events: {
        Row: {
          copied_by: string | null
          created_at: string
          destination_id: string | null
          destination_parent_id: string | null
          destination_type: string
          id: string
          library_item_id: string
        }
        ComputedFields: never
        Insert: {
          copied_by?: string | null
          created_at?: string
          destination_id?: string | null
          destination_parent_id?: string | null
          destination_type: string
          id?: string
          library_item_id: string
        }
        Update: {
          copied_by?: string | null
          created_at?: string
          destination_id?: string | null
          destination_parent_id?: string | null
          destination_type?: string
          id?: string
          library_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_reuse_events_library_item_id_fkey"
            columns: ["library_item_id"]
            isOneToOne: false
            referencedRelation: "content_library_items"
            referencedColumns: ["id"]
          },
        ]
      }
      course_assessment_results: {
        Row: {
          calculated_at: string
          completion_percent: number
          course_id: string
          coverage_percent: number
          created_at: string
          evidence_selection: string
          id: string
          maximum_score: number
          score: number
          score_percent: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          completion_percent?: number
          course_id: string
          coverage_percent?: number
          created_at?: string
          evidence_selection?: string
          id?: string
          maximum_score?: number
          score?: number
          score_percent?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          calculated_at?: string
          completion_percent?: number
          course_id?: string
          coverage_percent?: number
          created_at?: string
          evidence_selection?: string
          id?: string
          maximum_score?: number
          score?: number
          score_percent?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_assessment_results_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_certificates: {
        Row: {
          certificate_code: string
          course_id: string
          id: string
          issued_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_code: string
          course_id: string
          id?: string
          issued_at?: string
          user_id: string
        }
        Update: {
          certificate_code?: string
          course_id?: string
          id?: string
          issued_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          enrolled_at: string
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          enrolled_at?: string
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          enrolled_at?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_faqs: {
        Row: {
          answer: string
          course_id: string
          created_at: string
          id: string
          position: number
          question: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          course_id: string
          created_at?: string
          id?: string
          position?: number
          question: string
        }
        Update: {
          answer?: string
          course_id?: string
          created_at?: string
          id?: string
          position?: number
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_faqs_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_item_assessment_results: {
        Row: {
          calculated_at: string
          completed: boolean
          course_assessment_result_id: string
          course_item_id: string
          evidence_count: number
          id: string
          maximum_score: number
          normalization_target: number
          normalized_score: number
          score: number
          score_percent: number
          title_snapshot: string | null
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          completed?: boolean
          course_assessment_result_id: string
          course_item_id: string
          evidence_count?: number
          id?: string
          maximum_score?: number
          normalization_target?: number
          normalized_score?: number
          score?: number
          score_percent?: number
          title_snapshot?: string | null
        }
        Update: {
          calculated_at?: string
          completed?: boolean
          course_assessment_result_id?: string
          course_item_id?: string
          evidence_count?: number
          id?: string
          maximum_score?: number
          normalization_target?: number
          normalized_score?: number
          score?: number
          score_percent?: number
          title_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_item_assessment_results_course_assessment_result_id_fkey"
            columns: ["course_assessment_result_id"]
            isOneToOne: false
            referencedRelation: "course_assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_item_assessment_results_course_item_id_fkey"
            columns: ["course_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
        ]
      }
      course_item_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          course_id: string
          course_item_id: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          course_id: string
          course_item_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          course_id?: string
          course_item_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_item_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_item_progress_course_item_id_fkey"
            columns: ["course_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
        ]
      }
      course_items: {
        Row: {
          assessment_type: string
          assessment_weight: number
          bypass_sequential_unlock: boolean
          course_id: string
          created_at: string
          description: string | null
          evidence_selection_override: string | null
          id: string
          is_free_preview: boolean
          is_required: boolean
          item_assessment_weight: number
          item_type: string
          lesson_id: string | null
          mastery_threshold_override: number | null
          normalization_target: number
          position: number
          quiz_id: string | null
          resource_url: string | null
          section_id: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_type?: string
          assessment_weight?: number
          bypass_sequential_unlock?: boolean
          course_id: string
          created_at?: string
          description?: string | null
          evidence_selection_override?: string | null
          id?: string
          is_free_preview?: boolean
          is_required?: boolean
          item_assessment_weight?: number
          item_type: string
          lesson_id?: string | null
          mastery_threshold_override?: number | null
          normalization_target?: number
          position?: number
          quiz_id?: string | null
          resource_url?: string | null
          section_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          assessment_type?: string
          assessment_weight?: number
          bypass_sequential_unlock?: boolean
          course_id?: string
          created_at?: string
          description?: string | null
          evidence_selection_override?: string | null
          id?: string
          is_free_preview?: boolean
          is_required?: boolean
          item_assessment_weight?: number
          item_type?: string
          lesson_id?: string | null
          mastery_threshold_override?: number | null
          normalization_target?: number
          position?: number
          quiz_id?: string | null
          resource_url?: string | null
          section_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_items_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_items_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "course_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      course_lesson_outcome_mappings: {
        Row: {
          contribution_weight: number
          course_item_id: string
          course_outcome_id: string
          created_at: string
          id: string
          lesson_outcome_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contribution_weight?: number
          course_item_id: string
          course_outcome_id: string
          created_at?: string
          id?: string
          lesson_outcome_id: string
          updated_at?: string
        }
        Update: {
          contribution_weight?: number
          course_item_id?: string
          course_outcome_id?: string
          created_at?: string
          id?: string
          lesson_outcome_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_lesson_outcome_mappings_course_item_id_fkey"
            columns: ["course_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_lesson_outcome_mappings_course_outcome_id_fkey"
            columns: ["course_outcome_id"]
            isOneToOne: false
            referencedRelation: "course_outcomes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_lesson_outcome_mappings_lesson_outcome_id_fkey"
            columns: ["lesson_outcome_id"]
            isOneToOne: false
            referencedRelation: "lesson_outcomes"
            referencedColumns: ["id"]
          },
        ]
      }
      course_orders: {
        Row: {
          admin_note: string | null
          amount_bdt: number
          confirmed_at: string | null
          confirmed_by: string | null
          course_id: string
          created_at: string
          id: string
          note: string | null
          payment_method: string
          practice_addon: boolean
          practice_addon_amount_bdt: number
          receipt_path: string | null
          sender_number: string | null
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_bdt: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          course_id: string
          created_at?: string
          id?: string
          note?: string | null
          payment_method: string
          practice_addon?: boolean
          practice_addon_amount_bdt?: number
          receipt_path?: string | null
          sender_number?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount_bdt?: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          course_id?: string
          created_at?: string
          id?: string
          note?: string | null
          payment_method?: string
          practice_addon?: boolean
          practice_addon_amount_bdt?: number
          receipt_path?: string | null
          sender_number?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_orders_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_outcome_assessment_results: {
        Row: {
          attained: boolean
          attainment_percent: number
          calculated_at: string
          course_assessment_result_id: string
          course_outcome_id: string
          coverage_percent: number
          evidence_count: number
          id: string
          mapped_weight: number
        }
        ComputedFields: never
        Insert: {
          attained?: boolean
          attainment_percent?: number
          calculated_at?: string
          course_assessment_result_id: string
          course_outcome_id: string
          coverage_percent?: number
          evidence_count?: number
          id?: string
          mapped_weight?: number
        }
        Update: {
          attained?: boolean
          attainment_percent?: number
          calculated_at?: string
          course_assessment_result_id?: string
          course_outcome_id?: string
          coverage_percent?: number
          evidence_count?: number
          id?: string
          mapped_weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_outcome_assessment_resu_course_assessment_result_id_fkey"
            columns: ["course_assessment_result_id"]
            isOneToOne: false
            referencedRelation: "course_assessment_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_outcome_assessment_results_course_outcome_id_fkey"
            columns: ["course_outcome_id"]
            isOneToOne: false
            referencedRelation: "course_outcomes"
            referencedColumns: ["id"]
          },
        ]
      }
      course_outcomes: {
        Row: {
          code: string
          course_id: string
          created_at: string
          description: string | null
          evidence_selection_override: string | null
          id: string
          mastery_threshold_override: number | null
          outcome: string
          position: number
          status: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          code: string
          course_id: string
          created_at?: string
          description?: string | null
          evidence_selection_override?: string | null
          id?: string
          mastery_threshold_override?: number | null
          outcome: string
          position?: number
          status?: string
          weight?: number
        }
        Update: {
          code?: string
          course_id?: string
          created_at?: string
          description?: string | null
          evidence_selection_override?: string | null
          id?: string
          mastery_threshold_override?: number | null
          outcome?: string
          position?: number
          status?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_outcomes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_progress: {
        Row: {
          completed_items: number
          course_id: string
          current_item_id: string | null
          id: string
          progress_percent: number
          total_items: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_items?: number
          course_id: string
          current_item_id?: string | null
          id?: string
          progress_percent?: number
          total_items?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_items?: number
          course_id?: string
          current_item_id?: string | null
          id?: string
          progress_percent?: number
          total_items?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_progress_current_item_id_fkey"
            columns: ["current_item_id"]
            isOneToOne: false
            referencedRelation: "course_items"
            referencedColumns: ["id"]
          },
        ]
      }
      course_resources: {
        Row: {
          bucket: string | null
          course_id: string
          created_at: string
          created_by: string | null
          description: string | null
          external_url: string | null
          file_name: string
          file_size: number
          id: string
          mime_type: string
          path: string | null
          position: number
          resource_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket?: string | null
          course_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          external_url?: string | null
          file_name: string
          file_size: number
          id?: string
          mime_type: string
          path?: string | null
          position?: number
          resource_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          bucket?: string | null
          course_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          external_url?: string | null
          file_name?: string
          file_size?: number
          id?: string
          mime_type?: string
          path?: string | null
          position?: number
          resource_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_resources_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_resources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_sections: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_sections_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_staff: {
        Row: {
          course_id: string
          create_content: boolean
          created_at: string
          created_by: string | null
          display_order: number
          edit_assigned_content: boolean
          edit_course_details: boolean
          grade_submissions: boolean
          id: string
          is_primary: boolean
          manage_course_staff: boolean
          manage_curriculum: boolean
          manage_enrollments: boolean
          publish_content: boolean
          run_live_classes: boolean
          show_to_learners: boolean
          staff_role: string
          updated_at: string
          user_id: string
          view_analytics: boolean
        }
        ComputedFields: never
        Insert: {
          course_id: string
          create_content?: boolean
          created_at?: string
          created_by?: string | null
          display_order?: number
          edit_assigned_content?: boolean
          edit_course_details?: boolean
          grade_submissions?: boolean
          id?: string
          is_primary?: boolean
          manage_course_staff?: boolean
          manage_curriculum?: boolean
          manage_enrollments?: boolean
          publish_content?: boolean
          run_live_classes?: boolean
          show_to_learners?: boolean
          staff_role?: string
          updated_at?: string
          user_id: string
          view_analytics?: boolean
        }
        Update: {
          course_id?: string
          create_content?: boolean
          created_at?: string
          created_by?: string | null
          display_order?: number
          edit_assigned_content?: boolean
          edit_course_details?: boolean
          grade_submissions?: boolean
          id?: string
          is_primary?: boolean
          manage_course_staff?: boolean
          manage_curriculum?: boolean
          manage_enrollments?: boolean
          publish_content?: boolean
          run_live_classes?: boolean
          show_to_learners?: boolean
          staff_role?: string
          updated_at?: string
          user_id?: string
          view_analytics?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "course_staff_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string | null
          cover_image_path: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          duration_minutes: number | null
          estimated_completion_minutes: number | null
          evidence_selection: string
          formative_weight: number
          id: string
          level: string | null
          mastery_threshold: number
          minimum_evidence_coverage: number
          offer_practice_addon: boolean
          organization_id: string | null
          original_price_bdt: number | null
          owner_id: string | null
          payment_instructions: string | null
          price_bdt: number | null
          slug: string | null
          status: string
          subtitle: string | null
          summative_weight: number
          thumbnail_path: string | null
          title: string
          topic: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cover_image_path?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          estimated_completion_minutes?: number | null
          evidence_selection?: string
          formative_weight?: number
          id?: string
          level?: string | null
          mastery_threshold?: number
          minimum_evidence_coverage?: number
          offer_practice_addon?: boolean
          organization_id?: string | null
          original_price_bdt?: number | null
          owner_id?: string | null
          payment_instructions?: string | null
          price_bdt?: number | null
          slug?: string | null
          status?: string
          subtitle?: string | null
          summative_weight?: number
          thumbnail_path?: string | null
          title: string
          topic?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          category?: string | null
          cover_image_path?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          estimated_completion_minutes?: number | null
          evidence_selection?: string
          formative_weight?: number
          id?: string
          level?: string | null
          mastery_threshold?: number
          minimum_evidence_coverage?: number
          offer_practice_addon?: boolean
          organization_id?: string | null
          original_price_bdt?: number | null
          owner_id?: string | null
          payment_instructions?: string | null
          price_bdt?: number | null
          slug?: string | null
          status?: string
          subtitle?: string | null
          summative_weight?: number
          thumbnail_path?: string | null
          title?: string
          topic?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_agent_changes: {
        Row: {
          actor_id: string
          after_document: NonNullable<Json>
          after_revision: string
          before_document: Json | null
          created_at: string
          id: string
          lesson_id: string
          session_id: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          after_document: NonNullable<Json>
          after_revision: string
          before_document?: Json | null
          created_at?: string
          id: string
          lesson_id: string
          session_id: string
          summary: NonNullable<Json>
        }
        Update: {
          actor_id?: string
          after_document?: NonNullable<Json>
          after_revision?: string
          before_document?: Json | null
          created_at?: string
          id?: string
          lesson_id?: string
          session_id?: string
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "creator_agent_changes_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_agent_changes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_agent_changes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "creator_agent_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_agent_project_files: {
        Row: {
          content: string
          created_at: string
          enabled: boolean
          id: string
          name: string
          project_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          enabled?: boolean
          id?: string
          name: string
          project_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          content?: string
          created_at?: string
          enabled?: boolean
          id?: string
          name?: string
          project_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "creator_agent_project_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "creator_agent_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_agent_projects: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_agent_projects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_agent_sessions: {
        Row: {
          created_at: string
          id: string
          lease_id: string | null
          lease_until: string | null
          lesson_id: string | null
          project_id: string | null
          state: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lease_id?: string | null
          lease_until?: string | null
          lesson_id?: string | null
          project_id?: string | null
          state?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lease_id?: string | null
          lease_until?: string | null
          lesson_id?: string | null
          project_id?: string | null
          state?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_agent_sessions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_agent_sessions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "creator_agent_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_agent_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_conversation_characters: {
        Row: {
          accent: string
          created_at: string
          creator_id: string
          id: string
          name: string
          pace: string
          provider: string
          role: string
          style: string
          updated_at: string
          voice_name: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          created_at?: string
          creator_id: string
          id?: string
          name: string
          pace?: string
          provider?: string
          role?: string
          style?: string
          updated_at?: string
          voice_name: string
        }
        Update: {
          accent?: string
          created_at?: string
          creator_id?: string
          id?: string
          name?: string
          pace?: string
          provider?: string
          role?: string
          style?: string
          updated_at?: string
          voice_name?: string
        }
        Relationships: []
      }
      creator_entitlement_overrides: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_entitlement_overrides_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_notes: {
        Row: {
          body: string
          created_at: string
          creator_id: string
          id: string
          pinned: boolean
          project_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          creator_id: string
          id?: string
          pinned?: boolean
          project_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          creator_id?: string
          id?: string
          pinned?: boolean
          project_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_notes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "creator_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_projects: {
        Row: {
          category: string
          color: string
          created_at: string
          creator_id: string
          description: string | null
          due_at: string | null
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          color?: string
          created_at?: string
          creator_id: string
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          color?: string
          created_at?: string
          creator_id?: string
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      creator_recent_access: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
          visited_at: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
          visited_at?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          visited_at?: string
        }
        Relationships: []
      }
      creator_resources: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          id: string
          project_id: string | null
          resource_type: string
          tags: string[]
          title: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          id?: string
          project_id?: string | null
          resource_type?: string
          tags?: string[]
          title: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          id?: string
          project_id?: string | null
          resource_type?: string
          tags?: string[]
          title?: string
          updated_at?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_resources_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "creator_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_subscriptions: {
        Row: {
          admin_note: string | null
          billing_interval: string | null
          created_at: string
          current_period_ends_at: string | null
          id: string
          plan_id: string
          provider: string | null
          provider_subscription_id: string | null
          status: string
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          billing_interval?: string | null
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          plan_id: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          billing_interval?: string | null
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          plan_id?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_tasks: {
        Row: {
          completed_at: string | null
          created_at: string
          creator_id: string
          description: string | null
          due_at: string | null
          id: string
          label: string | null
          position: number
          priority: string
          project_id: string | null
          recurrence: string
          related_url: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          creator_id: string
          description?: string | null
          due_at?: string | null
          id?: string
          label?: string | null
          position?: number
          priority?: string
          project_id?: string | null
          recurrence?: string
          related_url?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          creator_id?: string
          description?: string | null
          due_at?: string | null
          id?: string
          label?: string | null
          position?: number
          priority?: string
          project_id?: string | null
          recurrence?: string
          related_url?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "creator_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          learner_id: string
          organization_id: string
          revoked_at: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          learner_id: string
          organization_id: string
          revoked_at?: string | null
          token?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          learner_id?: string
          organization_id?: string
          revoked_at?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardian_invitations_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guardian_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_links: {
        Row: {
          created_at: string
          guardian_id: string
          id: string
          learner_id: string
          linked_by: string | null
          organization_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guardian_id: string
          id?: string
          learner_id: string
          linked_by?: string | null
          organization_id?: string | null
        }
        Update: {
          created_at?: string
          guardian_id?: string
          id?: string
          learner_id?: string
          linked_by?: string | null
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guardian_links_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guardian_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_activity_responses: {
        Row: {
          activity_id: string
          answers: NonNullable<Json>
          room_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          answers: NonNullable<Json>
          room_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          answers?: NonNullable<Json>
          room_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_activity_responses_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instant_live_activity_responses_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_admin_audit: {
        Row: {
          action: string
          admin_id: string
          booking_id: string | null
          created_at: string
          id: string
          reason: string | null
          room_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          booking_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          room_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          booking_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_admin_audit_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "instant_live_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instant_live_admin_audit_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_assets: {
        Row: {
          bucket: string
          created_at: string
          height: number
          id: string
          name: string
          owner_id: string
          path: string
          room_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          height: number
          id?: string
          name: string
          owner_id: string
          path: string
          room_id: string
          width: number
        }
        Update: {
          bucket?: string
          created_at?: string
          height?: number
          id?: string
          name?: string
          owner_id?: string
          path?: string
          room_id?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_assets_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_booking_invitees: {
        Row: {
          booking_id: string
          invited_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          invited_at?: string
          status?: string
          user_id: string
        }
        Update: {
          booking_id?: string
          invited_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_booking_invitees_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "instant_live_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_booking_scopes: {
        Row: {
          booking_id: string
          class_id: string | null
          course_id: string | null
          created_at: string
          id: string
          scope_type: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          scope_type: string
        }
        Update: {
          booking_id?: string
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          scope_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_booking_scopes_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "instant_live_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instant_live_booking_scopes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instant_live_booking_scopes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_bookings: {
        Row: {
          access_mode: string
          created_at: string
          creator_id: string
          description: string | null
          duration_minutes: number
          id: string
          room_locked: boolean
          scheduled_start_at: string
          started_room_id: string | null
          status: string
          timezone: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_mode?: string
          created_at?: string
          creator_id: string
          description?: string | null
          duration_minutes?: number
          id?: string
          room_locked?: boolean
          scheduled_start_at: string
          started_room_id?: string | null
          status?: string
          timezone: string
          title: string
          updated_at?: string
        }
        Update: {
          access_mode?: string
          created_at?: string
          creator_id?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          room_locked?: boolean
          scheduled_start_at?: string
          started_room_id?: string | null
          status?: string
          timezone?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_bookings_started_room_id_fkey"
            columns: ["started_room_id"]
            isOneToOne: true
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_chat_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          room_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          room_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          room_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_code_attempts: {
        Row: {
          attempted_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: never
          user_id: string
        }
        Update: {
          attempted_at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      instant_live_participants: {
        Row: {
          id: string
          joined_at: string
          last_seen_at: string
          left_at: string | null
          mic_muted: boolean
          role: string
          room_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          mic_muted?: boolean
          role: string
          room_id: string
          status?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          last_seen_at?: string
          left_at?: string | null
          mic_muted?: boolean
          role?: string
          room_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_responses: {
        Row: {
          answer: NonNullable<Json>
          question_id: string
          room_id: string
          score: number | null
          total: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          question_id: string
          room_id: string
          score?: number | null
          total?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: NonNullable<Json>
          question_id?: string
          room_id?: string
          score?: number | null
          total?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instant_live_responses_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      instant_live_rooms: {
        Row: {
          active_started_at: string
          created_at: string
          creator_id: string
          creator_last_seen_at: string
          elapsed_seconds: number
          ended_at: string | null
          expires_at: string
          id: string
          join_code: string
          learner_chat_enabled: boolean
          learner_mic_enabled: boolean
          learner_screen_share_enabled: boolean
          max_learners: number
          media_cleanup_at: string | null
          media_cleanup_attempted_at: string | null
          pause_until: string | null
          room_locked: boolean
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active_started_at?: string
          created_at?: string
          creator_id: string
          creator_last_seen_at?: string
          elapsed_seconds?: number
          ended_at?: string | null
          expires_at: string
          id?: string
          join_code: string
          learner_chat_enabled?: boolean
          learner_mic_enabled?: boolean
          learner_screen_share_enabled?: boolean
          max_learners?: number
          media_cleanup_at?: string | null
          media_cleanup_attempted_at?: string | null
          pause_until?: string | null
          room_locked?: boolean
          status?: string
          title: string
        }
        Update: {
          active_started_at?: string
          created_at?: string
          creator_id?: string
          creator_last_seen_at?: string
          elapsed_seconds?: number
          ended_at?: string | null
          expires_at?: string
          id?: string
          join_code?: string
          learner_chat_enabled?: boolean
          learner_mic_enabled?: boolean
          learner_screen_share_enabled?: boolean
          max_learners?: number
          media_cleanup_at?: string | null
          media_cleanup_attempted_at?: string | null
          pause_until?: string | null
          room_locked?: boolean
          status?: string
          title?: string
        }
        Relationships: []
      }
      instant_live_state: {
        Row: {
          asset_id: string | null
          board: NonNullable<Json>
          board_revision: number
          content: Json | null
          lease_until: string | null
          media_page: number
          presenter_id: string | null
          presenter_session: string | null
          revision: number
          room_id: string
          stage: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          board?: NonNullable<Json>
          board_revision?: number
          content?: Json | null
          lease_until?: string | null
          media_page?: number
          presenter_id?: string | null
          presenter_session?: string | null
          revision?: number
          room_id: string
          stage?: string
        }
        Update: {
          asset_id?: string | null
          board?: NonNullable<Json>
          board_revision?: number
          content?: Json | null
          lease_until?: string | null
          media_page?: number
          presenter_id?: string | null
          presenter_session?: string | null
          revision?: number
          room_id?: string
          stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "instant_live_state_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: true
            referencedRelation: "instant_live_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      ipa_chart_audio_assets: {
        Row: {
          accent: string
          asset_type: string
          created_at: string
          error_message: string | null
          file_size: number | null
          generated_by: string | null
          generation_model: string | null
          id: string
          live_public_url: string | null
          live_storage_bucket: string | null
          live_storage_path: string | null
          live_storage_provider: string | null
          mime_type: string | null
          pace: string | null
          pending_public_url: string | null
          pending_storage_bucket: string | null
          pending_storage_path: string | null
          pending_storage_provider: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          settings_revision: number | null
          sound_id: string
          status: string
          style: string | null
          updated_at: string
          voice_name: string | null
          word: string
          word_id: string | null
        }
        ComputedFields: never
        Insert: {
          accent: string
          asset_type: string
          created_at?: string
          error_message?: string | null
          file_size?: number | null
          generated_by?: string | null
          generation_model?: string | null
          id?: string
          live_public_url?: string | null
          live_storage_bucket?: string | null
          live_storage_path?: string | null
          live_storage_provider?: string | null
          mime_type?: string | null
          pace?: string | null
          pending_public_url?: string | null
          pending_storage_bucket?: string | null
          pending_storage_path?: string | null
          pending_storage_provider?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          settings_revision?: number | null
          sound_id: string
          status?: string
          style?: string | null
          updated_at?: string
          voice_name?: string | null
          word?: string
          word_id?: string | null
        }
        Update: {
          accent?: string
          asset_type?: string
          created_at?: string
          error_message?: string | null
          file_size?: number | null
          generated_by?: string | null
          generation_model?: string | null
          id?: string
          live_public_url?: string | null
          live_storage_bucket?: string | null
          live_storage_path?: string | null
          live_storage_provider?: string | null
          mime_type?: string | null
          pace?: string | null
          pending_public_url?: string | null
          pending_storage_bucket?: string | null
          pending_storage_path?: string | null
          pending_storage_provider?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          settings_revision?: number | null
          sound_id?: string
          status?: string
          style?: string | null
          updated_at?: string
          voice_name?: string | null
          word?: string
          word_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ipa_chart_audio_assets_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "ipa_chart_words"
            referencedColumns: ["id"]
          },
        ]
      }
      ipa_chart_audio_settings: {
        Row: {
          accent: string
          pace: string
          settings_revision: number
          style: string
          updated_at: string
          updated_by: string | null
          voice_name: string
        }
        ComputedFields: never
        Insert: {
          accent: string
          pace?: string
          settings_revision?: number
          style?: string
          updated_at?: string
          updated_by?: string | null
          voice_name?: string
        }
        Update: {
          accent?: string
          pace?: string
          settings_revision?: number
          style?: string
          updated_at?: string
          updated_by?: string | null
          voice_name?: string
        }
        Relationships: []
      }
      ipa_chart_settings: {
        Row: {
          active_view: string
          id: boolean
          revision: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active_view?: string
          id?: boolean
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active_view?: string
          id?: boolean
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ipa_chart_view_history: {
        Row: {
          active_view: string
          changed_by: string | null
          created_at: string
          id: string
          revision: number
        }
        ComputedFields: never
        Insert: {
          active_view: string
          changed_by?: string | null
          created_at?: string
          id?: string
          revision: number
        }
        Update: {
          active_view?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          revision?: number
        }
        Relationships: []
      }
      ipa_chart_vowel_contrast_pair_pronunciations: {
        Row: {
          accent: string
          created_at: string
          id: string
          left_pronunciation_id: string
          pair_id: string
          right_pronunciation_id: string
        }
        ComputedFields: never
        Insert: {
          accent: string
          created_at?: string
          id?: string
          left_pronunciation_id: string
          pair_id: string
          right_pronunciation_id: string
        }
        Update: {
          accent?: string
          created_at?: string
          id?: string
          left_pronunciation_id?: string
          pair_id?: string
          right_pronunciation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ipa_chart_vowel_contrast_pair_left_pronunciation_id_accent_fkey"
            columns: ["left_pronunciation_id", "accent"]
            isOneToOne: false
            referencedRelation: "ipa_chart_word_pronunciations"
            referencedColumns: ["id", "accent"]
          },
          {
            foreignKeyName: "ipa_chart_vowel_contrast_pair_pronunciations_pair_id_fkey"
            columns: ["pair_id"]
            isOneToOne: false
            referencedRelation: "ipa_chart_vowel_contrast_pairs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ipa_chart_vowel_contrast_pair_right_pronunciation_id_accen_fkey"
            columns: ["right_pronunciation_id", "accent"]
            isOneToOne: false
            referencedRelation: "ipa_chart_word_pronunciations"
            referencedColumns: ["id", "accent"]
          },
        ]
      }
      ipa_chart_vowel_contrast_pairs: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          pair_key: string
          sort_order: number
          source_pair_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          pair_key: string
          sort_order?: number
          source_pair_number: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          pair_key?: string
          sort_order?: number
          source_pair_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      ipa_chart_word_pronunciations: {
        Row: {
          accent: string
          created_at: string
          id: string
          ipa: string
          is_default: boolean
          part_of_speech: string | null
          sort_order: number
          sound_id: string
          source_url: string | null
          spelling_markup: string
          syllable_data: Json | null
          target_syllable_index: number | null
          updated_at: string
          word_id: string
        }
        ComputedFields: never
        Insert: {
          accent: string
          created_at?: string
          id?: string
          ipa: string
          is_default?: boolean
          part_of_speech?: string | null
          sort_order?: number
          sound_id: string
          source_url?: string | null
          spelling_markup: string
          syllable_data?: Json | null
          target_syllable_index?: number | null
          updated_at?: string
          word_id: string
        }
        Update: {
          accent?: string
          created_at?: string
          id?: string
          ipa?: string
          is_default?: boolean
          part_of_speech?: string | null
          sort_order?: number
          sound_id?: string
          source_url?: string | null
          spelling_markup?: string
          syllable_data?: Json | null
          target_syllable_index?: number | null
          updated_at?: string
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ipa_chart_word_pronunciations_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "ipa_chart_words"
            referencedColumns: ["id"]
          },
        ]
      }
      ipa_chart_words: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          normalized_spelling: string
          spelling: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          normalized_spelling: string
          spelling: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          normalized_spelling?: string
          spelling?: string
          updated_at?: string
        }
        Relationships: []
      }
      learner_streak_days: {
        Row: {
          activity_date: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          created_at?: string
          user_id: string
        }
        Update: {
          activity_date?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_skills: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          parent_id: string | null
          position: number
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          parent_id?: string | null
          position?: number
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          position?: number
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_skills_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "learning_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_target_skill_mappings: {
        Row: {
          created_at: string
          is_primary: boolean
          learning_target_id: string
          mapping_source: string
          skill_id: string
          updated_at: string
          weight_percent: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_primary?: boolean
          learning_target_id: string
          mapping_source?: string
          skill_id: string
          updated_at?: string
          weight_percent?: number
        }
        Update: {
          created_at?: string
          is_primary?: boolean
          learning_target_id?: string
          mapping_source?: string
          skill_id?: string
          updated_at?: string
          weight_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_target_skill_mappings_learning_target_id_fkey"
            columns: ["learning_target_id"]
            isOneToOne: false
            referencedRelation: "learning_targets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_target_skill_mappings_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "learning_skills"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_target_tags: {
        Row: {
          created_at: string
          learning_target_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          learning_target_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          learning_target_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_target_tags_learning_target_id_fkey"
            columns: ["learning_target_id"]
            isOneToOne: false
            referencedRelation: "learning_targets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_target_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "learning_taxonomy_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_target_taxonomy: {
        Row: {
          created_at: string
          learning_target_id: string
          mapping_source: string
          taxonomy_node_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          learning_target_id: string
          mapping_source?: string
          taxonomy_node_id: string
        }
        Update: {
          created_at?: string
          learning_target_id?: string
          mapping_source?: string
          taxonomy_node_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_target_taxonomy_learning_target_id_fkey"
            columns: ["learning_target_id"]
            isOneToOne: false
            referencedRelation: "learning_targets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_target_taxonomy_taxonomy_node_id_fkey"
            columns: ["taxonomy_node_id"]
            isOneToOne: false
            referencedRelation: "learning_taxonomy_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_targets: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          label: string
          normalized_label: string
          review_state: string
          status: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          label: string
          normalized_label: string
          review_state?: string
          status?: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          label?: string
          normalized_label?: string
          review_state?: string
          status?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      learning_taxonomy_nodes: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          parent_id: string | null
          position: number
          skill_id: string
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          parent_id?: string | null
          position?: number
          skill_id: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          position?: number
          skill_id?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_taxonomy_nodes_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "learning_skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_taxonomy_nodes_skill_id_parent_id_fkey"
            columns: ["skill_id", "parent_id"]
            isOneToOne: false
            referencedRelation: "learning_taxonomy_nodes"
            referencedColumns: ["skill_id", "id"]
          },
        ]
      }
      learning_taxonomy_tags: {
        Row: {
          created_at: string
          facet: string
          id: string
          label: string
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          facet: string
          id?: string
          label: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          facet?: string
          id?: string
          label?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      lesson_audio_files: {
        Row: {
          created_at: string | null
          duration_seconds: number | null
          external_url: string | null
          glossary: NonNullable<Json>
          id: string
          label: string
          lesson_id: string
          linked_slide_number: number | null
          narration_language: string
          public_url: string | null
          slide_id: string | null
          source_type: string
          storage_bucket: string | null
          storage_path: string | null
          storage_provider: string
          timing_source_fingerprint: string | null
          transcript: string | null
          translation_enabled: boolean
          word_timings: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          glossary?: NonNullable<Json>
          id?: string
          label: string
          lesson_id: string
          linked_slide_number?: number | null
          narration_language?: string
          public_url?: string | null
          slide_id?: string | null
          source_type?: string
          storage_bucket?: string | null
          storage_path?: string | null
          storage_provider?: string
          timing_source_fingerprint?: string | null
          transcript?: string | null
          translation_enabled?: boolean
          word_timings?: Json | null
        }
        Update: {
          created_at?: string | null
          duration_seconds?: number | null
          external_url?: string | null
          glossary?: NonNullable<Json>
          id?: string
          label?: string
          lesson_id?: string
          linked_slide_number?: number | null
          narration_language?: string
          public_url?: string | null
          slide_id?: string | null
          source_type?: string
          storage_bucket?: string | null
          storage_path?: string | null
          storage_provider?: string
          timing_source_fingerprint?: string | null
          transcript?: string | null
          translation_enabled?: boolean
          word_timings?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_audio_files_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_audio_files_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_blocks: {
        Row: {
          block_type: string
          content: NonNullable<Json>
          created_at: string
          id: string
          lesson_id: string
          position: number
          slide_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_type: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          lesson_id: string
          position: number
          slide_id: string
          updated_at?: string
        }
        Update: {
          block_type?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          lesson_id?: string
          position?: number
          slide_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_blocks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_blocks_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_outcomes: {
        Row: {
          code: string
          created_at: string
          id: string
          lesson_id: string
          outcome: string
          position: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          lesson_id: string
          outcome: string
          position?: number
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          lesson_id?: string
          outcome?: string
          position?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_outcomes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_phase_items: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          phase: string
          position: number
          slide_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          phase: string
          position: number
          slide_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          phase?: string
          position?: number
          slide_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_phase_items_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_phase_items_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_practice_learn_links: {
        Row: {
          created_at: string
          learn_item_id: string
          lesson_id: string
          practice_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          learn_item_id: string
          lesson_id: string
          practice_item_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          learn_item_id?: string
          lesson_id?: string
          practice_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_practice_learn_links_learn_item_id_lesson_id_fkey"
            columns: ["learn_item_id", "lesson_id"]
            isOneToOne: false
            referencedRelation: "lesson_phase_items"
            referencedColumns: ["id", "lesson_id"]
          },
          {
            foreignKeyName: "lesson_practice_learn_links_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_practice_learn_links_practice_item_id_lesson_id_fkey"
            columns: ["practice_item_id", "lesson_id"]
            isOneToOne: false
            referencedRelation: "lesson_phase_items"
            referencedColumns: ["id", "lesson_id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed: boolean | null
          created_at: string | null
          current_phase_item_id: string | null
          current_slide: number | null
          current_slide_number: number
          id: string
          lesson_id: string
          notes: NonNullable<Json>
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          created_at?: string | null
          current_phase_item_id?: string | null
          current_slide?: number | null
          current_slide_number?: number
          id?: string
          lesson_id: string
          notes?: NonNullable<Json>
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          created_at?: string | null
          current_phase_item_id?: string | null
          current_slide?: number | null
          current_slide_number?: number
          id?: string
          lesson_id?: string
          notes?: NonNullable<Json>
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_current_phase_item_id_fkey"
            columns: ["current_phase_item_id"]
            isOneToOne: false
            referencedRelation: "lesson_phase_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_slide_activities: {
        Row: {
          activity_data: Json | null
          activity_type: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          lesson_id: string
          needs_review: boolean
          position: number | null
          raw_text: string | null
          slide_id: string | null
          slide_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_data?: Json | null
          activity_type: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          lesson_id: string
          needs_review?: boolean
          position?: number | null
          raw_text?: string | null
          slide_id?: string | null
          slide_number: number
          updated_at?: string
        }
        Update: {
          activity_data?: Json | null
          activity_type?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          lesson_id?: string
          needs_review?: boolean
          position?: number | null
          raw_text?: string | null
          slide_id?: string | null
          slide_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_slide_activities_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_slide_activities_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_slide_activities_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          audio_url: string | null
          autoplay_duration_seconds: number
          autoplay_enabled: boolean
          autoplay_mode: string
          category: string | null
          cover_image_path: string | null
          created_at: string | null
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          duration_minutes: number | null
          estimated_completion_minutes: number | null
          id: string
          lesson_template: string
          level: string | null
          pdf_path: string | null
          pdf_url: string | null
          practice_module_id: string | null
          slug: string | null
          status: string
          subtitle: string | null
          thumbnail_path: string | null
          timer_minutes: number | null
          title: string
          topic: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          autoplay_duration_seconds?: number
          autoplay_enabled?: boolean
          autoplay_mode?: string
          category?: string | null
          cover_image_path?: string | null
          created_at?: string | null
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          estimated_completion_minutes?: number | null
          id?: string
          lesson_template?: string
          level?: string | null
          pdf_path?: string | null
          pdf_url?: string | null
          practice_module_id?: string | null
          slug?: string | null
          status?: string
          subtitle?: string | null
          thumbnail_path?: string | null
          timer_minutes?: number | null
          title: string
          topic?: string | null
          updated_at?: string | null
        }
        Update: {
          audio_url?: string | null
          autoplay_duration_seconds?: number
          autoplay_enabled?: boolean
          autoplay_mode?: string
          category?: string | null
          cover_image_path?: string | null
          created_at?: string | null
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          estimated_completion_minutes?: number | null
          id?: string
          lesson_template?: string
          level?: string | null
          pdf_path?: string | null
          pdf_url?: string | null
          practice_module_id?: string | null
          slug?: string | null
          status?: string
          subtitle?: string | null
          thumbnail_path?: string | null
          timer_minutes?: number | null
          title?: string
          topic?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_practice_module_id_fkey"
            columns: ["practice_module_id"]
            isOneToOne: true
            referencedRelation: "practice_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      level_test_grade_bands: {
        Row: {
          cefr_level: string
          created_at: string
          guidance_text: string
          id: string
          label: string
          max_percentage: number
          min_percentage: number
          position: number
          test_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cefr_level: string
          created_at?: string
          guidance_text?: string
          id?: string
          label: string
          max_percentage: number
          min_percentage: number
          position?: number
          test_id: string
          updated_at?: string
        }
        Update: {
          cefr_level?: string
          created_at?: string
          guidance_text?: string
          id?: string
          label?: string
          max_percentage?: number
          min_percentage?: number
          position?: number
          test_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_test_grade_bands_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "level_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      level_test_questions: {
        Row: {
          cefr_band: Database["public"]["Enums"]["cefr_level"]
          correct_answer: string
          correct_answers: Json | null
          created_at: string
          explanation: string | null
          id: string
          option_a: string
          option_b: string
          option_c: string
          option_d: string | null
          options: Json | null
          position: number
          question_text: string
          question_type: Database["public"]["Enums"]["level_test_question_type"]
          reading_passage_id: string | null
          section: Database["public"]["Enums"]["level_test_section"]
          section_id: string | null
          status: string
          test_id: string | null
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          cefr_band: Database["public"]["Enums"]["cefr_level"]
          correct_answer: string
          correct_answers?: Json | null
          created_at?: string
          explanation?: string | null
          id?: string
          option_a: string
          option_b: string
          option_c: string
          option_d?: string | null
          options?: Json | null
          position?: number
          question_text: string
          question_type?: Database["public"]["Enums"]["level_test_question_type"]
          reading_passage_id?: string | null
          section: Database["public"]["Enums"]["level_test_section"]
          section_id?: string | null
          status?: string
          test_id?: string | null
          updated_at?: string
          weight?: number
        }
        Update: {
          cefr_band?: Database["public"]["Enums"]["cefr_level"]
          correct_answer?: string
          correct_answers?: Json | null
          created_at?: string
          explanation?: string | null
          id?: string
          option_a?: string
          option_b?: string
          option_c?: string
          option_d?: string | null
          options?: Json | null
          position?: number
          question_text?: string
          question_type?: Database["public"]["Enums"]["level_test_question_type"]
          reading_passage_id?: string | null
          section?: Database["public"]["Enums"]["level_test_section"]
          section_id?: string | null
          status?: string
          test_id?: string | null
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "level_test_questions_reading_passage_id_fkey"
            columns: ["reading_passage_id"]
            isOneToOne: false
            referencedRelation: "reading_passages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "level_test_questions_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "level_test_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "level_test_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "level_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      level_test_result_cards: {
        Row: {
          cefr_level: string
          guidance_text: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cefr_level: string
          guidance_text: string
          id?: string
          updated_at?: string
        }
        Update: {
          cefr_level?: string
          guidance_text?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      level_test_results: {
        Row: {
          answers: NonNullable<Json>
          cefr_level: Database["public"]["Enums"]["cefr_level"]
          completed_at: string
          id: string
          maximum_weighted_score: number | null
          percentage: number | null
          raw_score: number
          section_scores: NonNullable<Json>
          test_id: string | null
          test_snapshot: NonNullable<Json>
          time_taken_seconds: number
          total_questions: number | null
          user_id: string
          weighted_score: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          cefr_level: Database["public"]["Enums"]["cefr_level"]
          completed_at?: string
          id?: string
          maximum_weighted_score?: number | null
          percentage?: number | null
          raw_score: number
          section_scores?: NonNullable<Json>
          test_id?: string | null
          test_snapshot?: NonNullable<Json>
          time_taken_seconds?: number
          total_questions?: number | null
          user_id: string
          weighted_score: number
        }
        Update: {
          answers?: NonNullable<Json>
          cefr_level?: Database["public"]["Enums"]["cefr_level"]
          completed_at?: string
          id?: string
          maximum_weighted_score?: number | null
          percentage?: number | null
          raw_score?: number
          section_scores?: NonNullable<Json>
          test_id?: string | null
          test_snapshot?: NonNullable<Json>
          time_taken_seconds?: number
          total_questions?: number | null
          user_id?: string
          weighted_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "level_test_results_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "level_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      level_test_sections: {
        Row: {
          created_at: string
          description: string
          id: string
          position: number
          questions_to_draw: number
          randomize_questions: boolean
          test_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          position?: number
          questions_to_draw?: number
          randomize_questions?: boolean
          test_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          position?: number
          questions_to_draw?: number
          randomize_questions?: boolean
          test_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "level_test_sections_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "level_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      level_tests: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          duration_seconds: number | null
          id: string
          instructions: string
          require_all_answers: boolean
          show_question_numbers: boolean
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds?: number | null
          id?: string
          instructions?: string
          require_all_answers?: boolean
          show_question_numbers?: boolean
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          duration_seconds?: number | null
          id?: string
          instructions?: string
          require_all_answers?: boolean
          show_question_numbers?: boolean
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      live_activity_responses: {
        Row: {
          activity_id: string
          answers: Json | null
          id: string
          score: number
          session_id: string
          submitted_at: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          answers?: Json | null
          id?: string
          score?: number
          session_id: string
          submitted_at?: string
          total?: number
          user_id: string
        }
        Update: {
          activity_id?: string
          answers?: Json | null
          id?: string
          score?: number
          session_id?: string
          submitted_at?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_responses_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_activity_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_activity_states: {
        Row: {
          activity_id: string | null
          closes_at: string | null
          id: string
          opens_at: string | null
          session_id: string
          slide_id: string | null
          state: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          closes_at?: string | null
          id?: string
          opens_at?: string | null
          session_id: string
          slide_id?: string | null
          state?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          activity_id?: string | null
          closes_at?: string | null
          id?: string
          opens_at?: string | null
          session_id?: string
          slide_id?: string | null
          state?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_states_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_activity_states_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_activity_states_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      live_attendance: {
        Row: {
          current_slide_number: number | null
          first_joined_at: string
          id: string
          last_seen_at: string
          session_id: string
          total_seconds: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_slide_number?: number | null
          first_joined_at?: string
          id?: string
          last_seen_at?: string
          session_id: string
          total_seconds?: number
          user_id: string
        }
        Update: {
          current_slide_number?: number | null
          first_joined_at?: string
          id?: string
          last_seen_at?: string
          session_id?: string
          total_seconds?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          payload: NonNullable<Json>
          session_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          payload?: NonNullable<Json>
          session_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_group_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "live_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      live_groups: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          session_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          session_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          session_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_groups_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_hand_raises: {
        Row: {
          created_at: string
          id: string
          kind: string
          resolved_at: string | null
          resolved_by: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          resolved_at?: string | null
          resolved_by?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          resolved_at?: string | null
          resolved_by?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_hand_raises_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_messages: {
        Row: {
          body: string
          channel: string
          created_at: string
          deleted_at: string | null
          group_id: string | null
          id: string
          recipient_id: string | null
          sender_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: string
          created_at?: string
          deleted_at?: string | null
          group_id?: string | null
          id?: string
          recipient_id?: string | null
          sender_id: string
          session_id: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          deleted_at?: string | null
          group_id?: string | null
          id?: string
          recipient_id?: string | null
          sender_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_messages_group_fk"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "live_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_poll_answers: {
        Row: {
          answer: NonNullable<Json>
          created_at: string
          id: string
          poll_id: string
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          created_at?: string
          id?: string
          poll_id: string
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: NonNullable<Json>
          created_at?: string
          id?: string
          poll_id?: string
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_poll_answers_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "live_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_poll_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_polls: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string | null
          id: string
          opens_at: string | null
          options: NonNullable<Json>
          poll_type: string
          question: string
          session_id: string
          slide_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          opens_at?: string | null
          options?: NonNullable<Json>
          poll_type: string
          question: string
          session_id: string
          slide_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          opens_at?: string | null
          options?: NonNullable<Json>
          poll_type?: string
          question?: string
          session_id?: string
          slide_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_polls_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_polls_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      live_session_members: {
        Row: {
          created_at: string
          id: string
          joined_at: string | null
          left_at: string | null
          role: string
          session_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          joined_at?: string | null
          left_at?: string | null
          role: string
          session_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          joined_at?: string | null
          left_at?: string | null
          role?: string
          session_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_session_members_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_session_playlist_items: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_type: string
          lesson_id: string | null
          position: number
          session_id: string
          slide_id: string | null
          slide_number: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_type: string
          lesson_id?: string | null
          position: number
          session_id: string
          slide_id?: string | null
          slide_number?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_type?: string
          lesson_id?: string | null
          position?: number
          session_id?: string
          slide_id?: string | null
          slide_number?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_session_playlist_items_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_playlist_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_playlist_items_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      live_sessions: {
        Row: {
          active_playlist_item_id: string | null
          class_id: string
          course_id: string | null
          created_at: string
          created_by: string | null
          current_slide_number: number
          description: string | null
          duration_minutes: number
          ended_at: string | null
          external_meeting_url: string | null
          id: string
          lesson_id: string | null
          navigation_locked: boolean
          scheduled_at: string | null
          session_code: string
          started_at: string | null
          status: string
          teacher_id: string
          timer_ends_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_playlist_item_id?: string | null
          class_id: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          current_slide_number?: number
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          external_meeting_url?: string | null
          id?: string
          lesson_id?: string | null
          navigation_locked?: boolean
          scheduled_at?: string | null
          session_code: string
          started_at?: string | null
          status?: string
          teacher_id: string
          timer_ends_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active_playlist_item_id?: string | null
          class_id?: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          current_slide_number?: number
          description?: string | null
          duration_minutes?: number
          ended_at?: string | null
          external_meeting_url?: string | null
          id?: string
          lesson_id?: string | null
          navigation_locked?: boolean
          scheduled_at?: string | null
          session_code?: string
          started_at?: string | null
          status?: string
          teacher_id?: string
          timer_ends_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_sessions_active_playlist_item_id_fkey"
            columns: ["active_playlist_item_id"]
            isOneToOne: false
            referencedRelation: "live_session_playlist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      live_translation_usage: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          lesson_slide_activity_id: string | null
          narration_audio_file_id: string | null
          seconds_used: number
          usage_kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          lesson_slide_activity_id?: string | null
          narration_audio_file_id?: string | null
          seconds_used?: number
          usage_kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          lesson_slide_activity_id?: string | null
          narration_audio_file_id?: string | null
          seconds_used?: number
          usage_kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_translation_usage_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_translation_usage_lesson_slide_activity_id_fkey"
            columns: ["lesson_slide_activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_translation_usage_narration_audio_file_id_fkey"
            columns: ["narration_audio_file_id"]
            isOneToOne: false
            referencedRelation: "lesson_audio_files"
            referencedColumns: ["id"]
          },
        ]
      }
      live_voice_messages: {
        Row: {
          channel: string
          created_at: string
          deleted_at: string | null
          duration_seconds: number | null
          group_id: string | null
          id: string
          mime_type: string | null
          recipient_id: string | null
          sender_id: string
          session_id: string
          storage_path: string
          transcript: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          group_id?: string | null
          id?: string
          mime_type?: string | null
          recipient_id?: string | null
          sender_id: string
          session_id: string
          storage_path: string
          transcript?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          group_id?: string | null
          id?: string
          mime_type?: string | null
          recipient_id?: string | null
          sender_id?: string
          session_id?: string
          storage_path?: string
          transcript?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_voice_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "live_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_voice_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_whiteboard_pages: {
        Row: {
          document: NonNullable<Json>
          operations: NonNullable<Json>
          page_id: string
          revision: number
          session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          document?: NonNullable<Json>
          operations?: NonNullable<Json>
          page_id: string
          revision?: number
          session_id: string
          updated_at?: string
        }
        Update: {
          document?: NonNullable<Json>
          operations?: NonNullable<Json>
          page_id?: string
          revision?: number
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_whiteboard_pages_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: true
            referencedRelation: "live_session_playlist_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_whiteboard_pages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_whiteboards: {
        Row: {
          document: NonNullable<Json>
          operations: NonNullable<Json>
          revision: number
          session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          document?: NonNullable<Json>
          operations?: NonNullable<Json>
          revision?: number
          session_id: string
          updated_at?: string
        }
        Update: {
          document?: NonNullable<Json>
          operations?: NonNullable<Json>
          revision?: number
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_whiteboards_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          alt_text: string | null
          caption: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          file_name: string | null
          file_size: number | null
          id: string
          last_used_at: string
          lesson_id: string | null
          lesson_title: string | null
          mime_type: string | null
          owner_id: string
          public_url: string | null
          source: string
          storage_bucket: string | null
          storage_path: string | null
          storage_provider: string
          tags: string[]
          title: string | null
          type: string
          updated_at: string
          url: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          last_used_at?: string
          lesson_id?: string | null
          lesson_title?: string | null
          mime_type?: string | null
          owner_id: string
          public_url?: string | null
          source: string
          storage_bucket?: string | null
          storage_path?: string | null
          storage_provider?: string
          tags?: string[]
          title?: string | null
          type: string
          updated_at?: string
          url: string
          use_count?: number
        }
        Update: {
          alt_text?: string | null
          caption?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          last_used_at?: string
          lesson_id?: string | null
          lesson_title?: string | null
          mime_type?: string | null
          owner_id?: string
          public_url?: string | null
          source?: string
          storage_bucket?: string | null
          storage_path?: string | null
          storage_provider?: string
          tags?: string[]
          title?: string | null
          type?: string
          updated_at?: string
          url?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      narration_translation_cache: {
        Row: {
          created_at: string
          id: string
          model: string
          narration_audio_file_id: string
          public_url: string | null
          storage_path: string
          storage_provider: string
          target_language_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model?: string
          narration_audio_file_id: string
          public_url?: string | null
          storage_path: string
          storage_provider?: string
          target_language_code: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string
          narration_audio_file_id?: string
          public_url?: string | null
          storage_path?: string
          storage_provider?: string
          target_language_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "narration_translation_cache_narration_audio_file_id_fkey"
            columns: ["narration_audio_file_id"]
            isOneToOne: false
            referencedRelation: "lesson_audio_files"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_campaigns: {
        Row: {
          action_label: string | null
          audience: NonNullable<Json>
          audience_type: string
          category: string
          channels: NonNullable<Json>
          created_at: string
          created_by: string | null
          detail: string | null
          expires_at: string | null
          href: string | null
          id: string
          recipient_count: number
          scheduled_at: string | null
          sent_at: string | null
          status: string
          title: string
          tone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          audience?: NonNullable<Json>
          audience_type: string
          category?: string
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          detail?: string | null
          expires_at?: string | null
          href?: string | null
          id?: string
          recipient_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          title: string
          tone?: string
          updated_at?: string
        }
        Update: {
          action_label?: string | null
          audience?: NonNullable<Json>
          audience_type?: string
          category?: string
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          detail?: string | null
          expires_at?: string | null
          href?: string | null
          id?: string
          recipient_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          title?: string
          tone?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          attempted_at: string | null
          channel: string
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          notification_id: string
          provider: string | null
          provider_message_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          channel: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          notification_id: string
          provider?: string | null
          provider_message_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempted_at?: string | null
          channel?: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          notification_id?: string
          provider?: string | null
          provider_message_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "user_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_event_settings: {
        Row: {
          category: string
          default_channels: NonNullable<Json>
          enabled: boolean
          essential: boolean
          event_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          default_channels?: NonNullable<Json>
          enabled?: boolean
          essential?: boolean
          event_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          default_channels?: NonNullable<Json>
          enabled?: boolean
          essential?: boolean
          event_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          category: string
          email_enabled: boolean
          id: string
          in_app_enabled: boolean
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          email_enabled?: boolean
          id?: string
          in_app_enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          email_enabled?: boolean
          id?: string
          in_app_enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_scheduler_health: {
        Row: {
          last_error: string | null
          last_processed: number
          last_seen_at: string
          last_status: string
          scheduler_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          last_error?: string | null
          last_processed?: number
          last_seen_at?: string
          last_status?: string
          scheduler_name: string
          updated_at?: string
        }
        Update: {
          last_error?: string | null
          last_processed?: number
          last_seen_at?: string
          last_status?: string
          scheduler_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          action_label: string | null
          category: string
          channels: NonNullable<Json>
          created_at: string
          created_by: string | null
          detail_template: string | null
          href_template: string | null
          id: string
          name: string
          title_template: string
          tone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          category?: string
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          detail_template?: string | null
          href_template?: string | null
          id?: string
          name: string
          title_template: string
          tone?: string
          updated_at?: string
        }
        Update: {
          action_label?: string | null
          category?: string
          channels?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          detail_template?: string | null
          href_template?: string | null
          id?: string
          name?: string
          title_template?: string
          tone?: string
          updated_at?: string
        }
        Relationships: []
      }
      organization_entitlement_overrides: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          note: string | null
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          note?: string | null
          organization_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          note?: string | null
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_entitlement_overrides_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_subscriptions: {
        Row: {
          admin_note: string | null
          billing_interval: string | null
          created_at: string
          current_period_ends_at: string | null
          id: string
          organization_id: string
          plan_id: string
          provider: string | null
          provider_subscription_id: string | null
          status: string
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          billing_interval?: string | null
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          organization_id: string
          plan_id: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          billing_interval?: string | null
          created_at?: string
          current_period_ends_at?: string | null
          id?: string
          organization_id?: string
          plan_id?: string
          provider?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          accent_color: string | null
          brand_name: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          logo_url: string | null
          name: string
          slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          brand_name?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name: string
          slug?: string | null
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          brand_name?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      plan_entitlements: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean
          limit_value: number | null
          plan_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          plan_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          plan_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_style_revisions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          revision: number
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          revision: number
          settings: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          revision?: number
          settings?: NonNullable<Json>
        }
        Relationships: []
      }
      platform_style_settings: {
        Row: {
          id: boolean
          revision: number
          settings: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          revision?: number
          settings: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          revision?: number
          settings?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      practice_access_grants: {
        Row: {
          created_at: string
          ends_at: string | null
          granted_by: string
          id: string
          reason: string | null
          revoked_at: string | null
          starts_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          granted_by: string
          id?: string
          reason?: string | null
          revoked_at?: string | null
          starts_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          granted_by?: string
          id?: string
          reason?: string | null
          revoked_at?: string | null
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_access_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_billing_settings: {
        Row: {
          addon_price_bdt: number | null
          annual_price_bdt: number | null
          id: boolean
          monthly_price_bdt: number | null
          payment_instructions: string | null
          six_month_price_bdt: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          addon_price_bdt?: number | null
          annual_price_bdt?: number | null
          id?: boolean
          monthly_price_bdt?: number | null
          payment_instructions?: string | null
          six_month_price_bdt?: number | null
          updated_at?: string
        }
        Update: {
          addon_price_bdt?: number | null
          annual_price_bdt?: number | null
          id?: boolean
          monthly_price_bdt?: number | null
          payment_instructions?: string | null
          six_month_price_bdt?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      practice_modules: {
        Row: {
          access_type: string
          category: string
          content: NonNullable<Json>
          created_at: string
          creator_id: string
          description: string | null
          feature_image_path: string | null
          id: string
          lesson_id: string | null
          level: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_type?: string
          category: string
          content?: NonNullable<Json>
          created_at?: string
          creator_id: string
          description?: string | null
          feature_image_path?: string | null
          id?: string
          lesson_id?: string | null
          level?: string
          published_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          access_type?: string
          category?: string
          content?: NonNullable<Json>
          created_at?: string
          creator_id?: string
          description?: string | null
          feature_image_path?: string | null
          id?: string
          lesson_id?: string | null
          level?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_modules_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_modules_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_subscriptions: {
        Row: {
          admin_note: string | null
          amount_bdt: number
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          duration_months: number
          ends_at: string | null
          id: string
          payment_method: string | null
          receipt_path: string | null
          sender_number: string | null
          starts_at: string | null
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_bdt: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          duration_months: number
          ends_at?: string | null
          id?: string
          payment_method?: string | null
          receipt_path?: string | null
          sender_number?: string | null
          starts_at?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount_bdt?: number
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          duration_months?: number
          ends_at?: string | null
          id?: string
          payment_method?: string | null
          receipt_path?: string | null
          sender_number?: string | null
          starts_at?: string | null
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_tasks: {
        Row: {
          class_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_at: string | null
          estimated_minutes: number | null
          id: string
          learner_id: string
          priority: string
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          estimated_minutes?: number | null
          id?: string
          learner_id: string
          priority?: string
          status?: string
          task_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          estimated_minutes?: number | null
          id?: string
          learner_id?: string
          priority?: string
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_tasks_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          cefr_level: Database["public"]["Enums"]["cefr_level"] | null
          created_at: string | null
          email: string | null
          first_name: string | null
          full_name: string | null
          id: string
          label: string | null
          last_name: string | null
          role: string
          saved_block_background_colors: NonNullable<Json>
          social_links: NonNullable<Json>
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          cefr_level?: Database["public"]["Enums"]["cefr_level"] | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id: string
          label?: string | null
          last_name?: string | null
          role?: string
          saved_block_background_colors?: NonNullable<Json>
          social_links?: NonNullable<Json>
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          cefr_level?: Database["public"]["Enums"]["cefr_level"] | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          label?: string | null
          last_name?: string | null
          role?: string
          saved_block_background_colors?: NonNullable<Json>
          social_links?: NonNullable<Json>
          updated_at?: string | null
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_seen_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          answers: NonNullable<Json>
          assessment_attempt_id: string | null
          completed_at: string
          grading_source: string
          id: string
          lesson_slide_activity_id: string | null
          quiz_id: string | null
          score: number
          status: string
          time_taken_seconds: number | null
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          assessment_attempt_id?: string | null
          completed_at?: string
          grading_source?: string
          id?: string
          lesson_slide_activity_id?: string | null
          quiz_id?: string | null
          score: number
          status?: string
          time_taken_seconds?: number | null
          total: number
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          assessment_attempt_id?: string | null
          completed_at?: string
          grading_source?: string
          id?: string
          lesson_slide_activity_id?: string | null
          quiz_id?: string | null
          score?: number
          status?: string
          time_taken_seconds?: number | null
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_assessment_attempt_id_fkey"
            columns: ["assessment_attempt_id"]
            isOneToOne: false
            referencedRelation: "assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_lesson_slide_activity_id_fkey"
            columns: ["lesson_slide_activity_id"]
            isOneToOne: false
            referencedRelation: "lesson_slide_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_leaderboard_points: {
        Row: {
          created_at: string
          id: string
          points: number
          quiz_id: string | null
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          points: number
          quiz_id?: string | null
          reason?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          points?: number
          quiz_id?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_leaderboard_points_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_answer: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          options: Json | null
          question_number: number
          question_text: string
          question_type: string
          quiz_id: string
        }
        ComputedFields: never
        Insert: {
          correct_answer: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          options?: Json | null
          question_number: number
          question_text: string
          question_type: string
          quiz_id: string
        }
        Update: {
          correct_answer?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          options?: Json | null
          question_number?: number
          question_text?: string
          question_type?: string
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          course_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          level: string | null
          source_quiz_id: string | null
          status: string
          time_limit_seconds: number | null
          timer_minutes: number | null
          title: string
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          level?: string | null
          source_quiz_id?: string | null
          status?: string
          time_limit_seconds?: number | null
          timer_minutes?: number | null
          title: string
          topic?: string | null
        }
        Update: {
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          level?: string | null
          source_quiz_id?: string | null
          status?: string
          time_limit_seconds?: number | null
          timer_minutes?: number | null
          title?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_source_quiz_id_fkey"
            columns: ["source_quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_passages: {
        Row: {
          body: string
          cefr_band: string
          created_at: string
          id: string
          position: number
          section_id: string | null
          status: string
          test_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          cefr_band: string
          created_at?: string
          id?: string
          position?: number
          section_id?: string | null
          status?: string
          test_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          cefr_band?: string
          created_at?: string
          id?: string
          position?: number
          section_id?: string | null
          status?: string
          test_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_passages_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "level_test_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_passages_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "level_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      responses_legacy_archive_20260828: {
        Row: {
          created_at: string | null
          feedback: Json | null
          id: string
          lesson_id: string
          response: NonNullable<Json>
          score: number | null
          slide_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          feedback?: Json | null
          id?: string
          lesson_id: string
          response?: NonNullable<Json>
          score?: number | null
          slide_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          feedback?: Json | null
          id?: string
          lesson_id?: string
          response?: NonNullable<Json>
          score?: number | null
          slide_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "responses_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      slide_activities: {
        Row: {
          activity_type: string
          answer_key: Json | null
          created_at: string | null
          id: string
          items: Json | null
          lesson_id: string
          prompt: string | null
          slide_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          answer_key?: Json | null
          created_at?: string | null
          id?: string
          items?: Json | null
          lesson_id: string
          prompt?: string | null
          slide_id: string
          updated_at?: string | null
        }
        Update: {
          activity_type?: string
          answer_key?: Json | null
          created_at?: string | null
          id?: string
          items?: Json | null
          lesson_id?: string
          prompt?: string | null
          slide_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slide_activities_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slide_activities_slide_id_fkey"
            columns: ["slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      slides: {
        Row: {
          content: NonNullable<Json>
          content_order: string
          created_at: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          lesson_id: string
          linked_answer_slide_id: string | null
          raw_text: string | null
          require_practice_before_learn: boolean
          section_label: string | null
          slide_number: number
          title: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          content_order?: string
          created_at?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          lesson_id: string
          linked_answer_slide_id?: string | null
          raw_text?: string | null
          require_practice_before_learn?: boolean
          section_label?: string | null
          slide_number: number
          title?: string | null
          type: string
        }
        Update: {
          content?: NonNullable<Json>
          content_order?: string
          created_at?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          lesson_id?: string
          linked_answer_slide_id?: string | null
          raw_text?: string | null
          require_practice_before_learn?: boolean
          section_label?: string | null
          slide_number?: number
          title?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "slides_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slides_linked_answer_slide_id_fkey"
            columns: ["linked_answer_slide_id"]
            isOneToOne: false
            referencedRelation: "slides"
            referencedColumns: ["id"]
          },
        ]
      }
      speech_practice_categories: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          prompt_type: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          prompt_type: string
          sort_order?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          prompt_type?: string
          sort_order?: number
        }
        Relationships: []
      }
      speech_practice_prompts: {
        Row: {
          audio_variants: NonNullable<Json>
          category_id: string | null
          cefr_level: string | null
          created_at: string
          created_by: string | null
          difficulty: string | null
          id: string
          prompt_type: string
          source_key: string | null
          status: string
          tags: string[]
          target_sounds: string[]
          text: string
          title: string
          updated_at: string
          word_metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          audio_variants?: NonNullable<Json>
          category_id?: string | null
          cefr_level?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string | null
          id?: string
          prompt_type: string
          source_key?: string | null
          status?: string
          tags?: string[]
          target_sounds?: string[]
          text: string
          title: string
          updated_at?: string
          word_metadata?: NonNullable<Json>
        }
        Update: {
          audio_variants?: NonNullable<Json>
          category_id?: string | null
          cefr_level?: string | null
          created_at?: string
          created_by?: string | null
          difficulty?: string | null
          id?: string
          prompt_type?: string
          source_key?: string | null
          status?: string
          tags?: string[]
          target_sounds?: string[]
          text?: string
          title?: string
          updated_at?: string
          word_metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "speech_practice_prompts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "speech_practice_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          audience: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          monthly_price: number
          name: string
          plan_key: string
          position: number
          trial_days: number
          updated_at: string
          yearly_price: number
        }
        ComputedFields: never
        Insert: {
          audience?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          monthly_price?: number
          name: string
          plan_key: string
          position?: number
          trial_days?: number
          updated_at?: string
          yearly_price?: number
        }
        Update: {
          audience?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          monthly_price?: number
          name?: string
          plan_key?: string
          position?: number
          trial_days?: number
          updated_at?: string
          yearly_price?: number
        }
        Relationships: []
      }
      teacher_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          invited_by: string | null
          last_name: string | null
          revoked_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_notifications: {
        Row: {
          action_label: string | null
          archived_at: string | null
          campaign_id: string | null
          category: string
          created_at: string
          dedupe_key: string | null
          detail: string | null
          expires_at: string | null
          href: string | null
          id: string
          in_app_enabled: boolean
          metadata: NonNullable<Json>
          read_at: string | null
          source_id: string | null
          source_type: string | null
          title: string
          tone: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_label?: string | null
          archived_at?: string | null
          campaign_id?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          detail?: string | null
          expires_at?: string | null
          href?: string | null
          id?: string
          in_app_enabled?: boolean
          metadata?: NonNullable<Json>
          read_at?: string | null
          source_id?: string | null
          source_type?: string | null
          title: string
          tone?: string
          type: string
          user_id: string
        }
        Update: {
          action_label?: string | null
          archived_at?: string | null
          campaign_id?: string | null
          category?: string
          created_at?: string
          dedupe_key?: string | null
          detail?: string | null
          expires_at?: string | null
          href?: string | null
          id?: string
          in_app_enabled?: boolean
          metadata?: NonNullable<Json>
          read_at?: string | null
          source_id?: string | null
          source_type?: string | null
          title?: string
          tone?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_notifications_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "notification_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_generation_preferences: {
        Row: {
          created_at: string
          language_code: string
          locked: boolean
          pace: string
          provider: string
          style: string
          updated_at: string
          user_id: string
          voice_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          language_code?: string
          locked?: boolean
          pace?: string
          provider?: string
          style?: string
          updated_at?: string
          user_id: string
          voice_name?: string
        }
        Update: {
          created_at?: string
          language_code?: string
          locked?: boolean
          pace?: string
          provider?: string
          style?: string
          updated_at?: string
          user_id?: string
          voice_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_generation_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          created_at: string
          id: string
          lesson_id: string | null
          quiz_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id?: string | null
          quiz_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string | null
          quiz_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      wordverse_progress: {
        Row: {
          confidence: number | null
          correct_count: number
          created_at: string
          id: string
          last_viewed_at: string | null
          next_review_at: string | null
          practice_count: number
          saved: boolean
          state: string
          updated_at: string
          user_id: string
          view_count: number
          word_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          correct_count?: number
          created_at?: string
          id?: string
          last_viewed_at?: string | null
          next_review_at?: string | null
          practice_count?: number
          saved?: boolean
          state?: string
          updated_at?: string
          user_id: string
          view_count?: number
          word_id: string
        }
        Update: {
          confidence?: number | null
          correct_count?: number
          created_at?: string
          id?: string
          last_viewed_at?: string | null
          next_review_at?: string | null
          practice_count?: number
          saved?: boolean
          state?: string
          updated_at?: string
          user_id?: string
          view_count?: number
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wordverse_progress_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "wordverse_words"
            referencedColumns: ["id"]
          },
        ]
      }
      wordverse_relationships: {
        Row: {
          created_at: string
          id: string
          relationship_type: string
          source_word_id: string
          strength: number
          target_word_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          relationship_type: string
          source_word_id: string
          strength?: number
          target_word_id: string
        }
        Update: {
          created_at?: string
          id?: string
          relationship_type?: string
          source_word_id?: string
          strength?: number
          target_word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wordverse_relationships_source_word_id_fkey"
            columns: ["source_word_id"]
            isOneToOne: false
            referencedRelation: "wordverse_words"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wordverse_relationships_target_word_id_fkey"
            columns: ["target_word_id"]
            isOneToOne: false
            referencedRelation: "wordverse_words"
            referencedColumns: ["id"]
          },
        ]
      }
      wordverse_topics: {
        Row: {
          color: string
          created_at: string
          description: string
          id: string
          name: string
          position: number
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          description?: string
          id?: string
          name: string
          position?: number
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          position?: number
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      wordverse_words: {
        Row: {
          antonyms: NonNullable<Json>
          audio_url: string | null
          cefr_level: string | null
          collocations: NonNullable<Json>
          common_mistakes: NonNullable<Json>
          created_at: string
          definition: string
          examples: NonNullable<Json>
          frequency_score: number
          grammar_patterns: NonNullable<Json>
          id: string
          origin: string | null
          pronunciation: string | null
          register: string | null
          slug: string
          status: string
          synonyms: NonNullable<Json>
          topic_id: string | null
          translation: string | null
          updated_at: string
          word: string
          word_class: string | null
          word_family: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          antonyms?: NonNullable<Json>
          audio_url?: string | null
          cefr_level?: string | null
          collocations?: NonNullable<Json>
          common_mistakes?: NonNullable<Json>
          created_at?: string
          definition: string
          examples?: NonNullable<Json>
          frequency_score?: number
          grammar_patterns?: NonNullable<Json>
          id?: string
          origin?: string | null
          pronunciation?: string | null
          register?: string | null
          slug: string
          status?: string
          synonyms?: NonNullable<Json>
          topic_id?: string | null
          translation?: string | null
          updated_at?: string
          word: string
          word_class?: string | null
          word_family?: NonNullable<Json>
        }
        Update: {
          antonyms?: NonNullable<Json>
          audio_url?: string | null
          cefr_level?: string | null
          collocations?: NonNullable<Json>
          common_mistakes?: NonNullable<Json>
          created_at?: string
          definition?: string
          examples?: NonNullable<Json>
          frequency_score?: number
          grammar_patterns?: NonNullable<Json>
          id?: string
          origin?: string | null
          pronunciation?: string | null
          register?: string | null
          slug?: string
          status?: string
          synonyms?: NonNullable<Json>
          topic_id?: string | null
          translation?: string | null
          updated_at?: string
          word?: string
          word_class?: string | null
          word_family?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "wordverse_words_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "wordverse_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      writing_submissions: {
        Row: {
          activity_id: string
          activity_type: string
          ai_feedback: Json | null
          ai_score: number | null
          assessment_attempt_id: string | null
          assessment_response_id: string | null
          attempt_id: string | null
          created_at: string
          id: string
          learner_id: string
          lesson_id: string | null
          mode: string | null
          prompt: string | null
          question_key: string
          quiz_id: string | null
          self_marked: boolean | null
          status: string
          submission_text: string
          teacher_feedback: string | null
          teacher_score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          activity_type: string
          ai_feedback?: Json | null
          ai_score?: number | null
          assessment_attempt_id?: string | null
          assessment_response_id?: string | null
          attempt_id?: string | null
          created_at?: string
          id?: string
          learner_id: string
          lesson_id?: string | null
          mode?: string | null
          prompt?: string | null
          question_key?: string
          quiz_id?: string | null
          self_marked?: boolean | null
          status?: string
          submission_text: string
          teacher_feedback?: string | null
          teacher_score?: number | null
          updated_at?: string
        }
        Update: {
          activity_id?: string
          activity_type?: string
          ai_feedback?: Json | null
          ai_score?: number | null
          assessment_attempt_id?: string | null
          assessment_response_id?: string | null
          attempt_id?: string | null
          created_at?: string
          id?: string
          learner_id?: string
          lesson_id?: string | null
          mode?: string | null
          prompt?: string | null
          question_key?: string
          quiz_id?: string | null
          self_marked?: boolean | null
          status?: string
          submission_text?: string
          teacher_feedback?: string | null
          teacher_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "writing_submissions_assessment_attempt_id_fkey"
            columns: ["assessment_attempt_id"]
            isOneToOne: false
            referencedRelation: "assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "writing_submissions_assessment_response_id_fkey"
            columns: ["assessment_response_id"]
            isOneToOne: false
            referencedRelation: "assessment_responses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "writing_submissions_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "writing_submissions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "writing_submissions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      blog_editor_role: { Args: Record<PropertyKey, never>; Returns: string }
      can_access_instant_room: {
        Args: { target_room_id: string }
        Returns: boolean
      }
      can_access_live_session: {
        Args: { target_session_id: string }
        Returns: boolean
      }
      can_manage_blog_post: {
        Args: { target_post_id: string }
        Returns: boolean
      }
      can_manage_course_staff: {
        Args: { target_course_id: string }
        Returns: boolean
      }
      claim_ai_generation_lock: {
        Args: {
          p_cache_key: string
          p_owner_token: string
          p_ttl_seconds?: number
        }
        Returns: boolean
      }
      creator_agent_commit: {
        Args: {
          p_actor: string
          p_change: string
          p_document: Json
          p_expected: string
          p_session: string
          p_summary: Json
        }
        Returns: Json
      }
      creator_agent_snapshot: { Args: { p_lesson: string }; Returns: Json }
      finish_ai_tutor_session: {
        Args: { p_cancel?: boolean; p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      get_ai_tutor_access: { Args: { p_user_id: string }; Returns: Json }
      get_quiz_question_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          question_count: number
          quiz_id: string
        }[]
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_live_session_teacher: {
        Args: { target_session_id: string }
        Returns: boolean
      }
      mutate_live_whiteboard: {
        Args: { p_mutation: Json; p_session: string; p_teacher: boolean }
        Returns: Json
      }
      mutate_live_whiteboard_page: {
        Args: {
          p_mutation: Json
          p_page: string
          p_session: string
          p_teacher: boolean
        }
        Returns: Json
      }
      parse_ipa_syllable_data: { Args: { input_ipa: string }; Returns: Json }
      record_blog_post_view: {
        Args: {
          input_post_id: string
          input_user_id?: string
          input_visitor_key: string
        }
        Returns: boolean
      }
      release_ai_credits: {
        Args: { p_reserved_credits: number; p_user_id: string }
        Returns: undefined
      }
      release_ai_generation_lock: {
        Args: { p_cache_key: string; p_owner_token: string }
        Returns: undefined
      }
      remove_cancelled_course_learner: {
        Args: { p_actor_id: string; p_course_id: string; p_user_id: string }
        Returns: {
          receipt_paths: string[]
        }[]
      }
      reorder_live_slides: {
        Args: { p_order: string[]; p_session: string }
        Returns: undefined
      }
      reserve_ai_credits: {
        Args: { p_credits: number; p_daily_limit: number; p_user_id: string }
        Returns: {
          allowed: boolean
          remaining: number
        }[]
      }
      reserve_ai_tutor_session: {
        Args: { p_requested_minutes: number; p_user_id: string }
        Returns: Json
      }
      save_learning_target_classification: {
        Args: {
          p_category_ids?: string[]
          p_primary_skill_id: string
          p_skill_ids?: string[]
          p_tag_ids?: string[]
          p_target_id: string
        }
        Returns: undefined
      }
      settle_ai_credits: {
        Args: {
          p_actual_credits: number
          p_audio_seconds?: number
          p_cache_hit?: boolean
          p_feature_key: string
          p_input_tokens?: number
          p_output_tokens?: number
          p_reserved_credits: number
          p_user_id: string
        }
        Returns: undefined
      }
      soft_delete_speech_practice_category: {
        Args: { p_category_id: string }
        Returns: undefined
      }
      wordverse_admin_publish: { Args: { p_ids: string[] }; Returns: number }
      wordverse_admin_save: {
        Args: {
          p_expected: string
          p_id: string
          p_links: Json
          p_status: string
          p_word: Json
        }
        Returns: string
      }
    }
    Enums: {
      cefr_level: "A1" | "A2" | "B1" | "B2" | "C1" | "C2"
      level_test_question_type:
        | "MCQ"
        | "TRUE_FALSE"
        | "MULTIPLE_SELECT"
        | "FILL"
      level_test_section: "USE_OF_ENGLISH" | "READING"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      cefr_level: ["A1", "A2", "B1", "B2", "C1", "C2"],
      level_test_question_type: [
        "MCQ",
        "TRUE_FALSE",
        "MULTIPLE_SELECT",
        "FILL",
      ],
      level_test_section: ["USE_OF_ENGLISH", "READING"],
    },
  },
} as const
