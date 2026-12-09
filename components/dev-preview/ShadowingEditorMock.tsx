"use client";

import { X } from "lucide-react";
import { BuilderModalLayer } from "@/components/BuilderModalLayer";
import { ShadowingEditor, type Activity } from "@/components/InLessonActivitiesEditor";
import type { Json } from "@/types/database.types";

const activity: Activity = {
  id: "shadowing-editor-preview",
  lesson_id: "local-preview",
  slide_number: 3,
  activity_type: "SHADOWING",
  needs_review: false,
  raw_text: "A local mock for creator editor layout review.",
  activity_data: {
    title: "Listen. Say it. Compare.",
    target_text: "This is a potato.",
    audio_url: "https://media.brenup.com/ai-recordings/voiceovers/demo/saved/long-shadowing-example-audio-file.opus",
    prompts: [
      { id: "preview-sentence-1", text: "This is a potato.", audio_url: "https://media.brenup.com/ai-recordings/voiceovers/demo/saved/long-shadowing-example-audio-file.opus" },
      { id: "preview-sentence-2", text: "The potato is on the table.", audio_url: "" },
    ],
    max_attempts: 3,
    max_recording_seconds: 15,
  } as Json,
};

export function ShadowingEditorMock() {
  return <BuilderModalLayer label="Shadowing editor preview" scrollable={false}>
    <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl min-w-0 flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-5">
      <header className="flex shrink-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-moss">Activity editor · local preview</p>
          <h1 className="mt-1 text-lg font-semibold">Shadowing Activity</h1>
          <p className="mt-1 truncate text-sm text-[var(--br-text-muted)]">Slide 3 · Repeat With Awareness</p>
        </div>
        <button type="button" className="shrink-0 rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" aria-label="Close preview"><X size={15} /></button>
      </header>
      <div className="mt-3 min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ShadowingEditor activity={activity} onSave={() => {}} />
      </div>
    </div>
  </BuilderModalLayer>;
}
