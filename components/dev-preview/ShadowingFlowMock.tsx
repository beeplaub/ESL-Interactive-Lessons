"use client";

import { useState } from "react";
import type { Json } from "@/types/database.types";
import { LessonActivityPanel } from "@/components/LessonActivityPanel";

type Prompt = {
  id: string;
  title: string;
  text: string;
  cefr_level: string | null;
  accent: string;
  audio_url: string;
};

export function ShadowingFlowMock({ prompt }: { prompt: Prompt | null }) {
  const [complete, setComplete] = useState(false);
  const data = prompt ? {
    title: "Listen. Say it. Compare.",
    prompt: "Listen. Say it. Compare.",
    description: "One clear action at a time. Your next step unlocks when you’re ready.",
    layered_flow: true,
    shadowing_mode: "SENTENCE_AB",
    audio_url: prompt.audio_url,
    target_text: prompt.text,
    max_attempts: 3,
    max_recording_seconds: 15,
    accent: prompt.accent,
    cefr_level: prompt.cefr_level,
    library_items: [{
      source_prompt_id: prompt.id,
      title: prompt.title,
      text: prompt.text,
      audio_url: prompt.audio_url,
      accent: prompt.accent,
      cefr_level: prompt.cefr_level,
      target_sounds: [],
      tags: [],
    }],
  } as unknown as Json : null;

  return (
    <main className="min-h-[calc(100dvh-64px)] bg-[#f7f7fb] px-4 py-6 text-slate-900 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <a href="/admin/speech-practice" className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-bold text-slate-600 transition hover:bg-white hover:text-violet-800">← Back to practice library</a>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-violet-700">✦ Flow concept preview</span>
        </div>
          {prompt && data ? <>
            {complete ? <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm font-bold text-emerald-800">Preview activity finished. It was not saved.</div> : null}
            <LessonActivityPanel
              activity={{ id: "local-shadowing-preview", activity_type: "SHADOWING", activity_data: data }}
              onNext={() => setComplete(true)}
              nextLabel="Preview complete"
              previewOnly
              preserveDraft={false}
            />
          </> : <div className="mx-auto max-w-xl rounded-[28px] border border-slate-200 bg-white py-12 text-center shadow-sm">
            <p className="text-lg font-extrabold">No approved Shadowing audio is available</p>
            <p className="mt-2 text-sm leading-6 text-slate-500">Approve a Shadowing prompt with British or American audio in the Speech Practice Library, then reload this local preview.</p>
            <a href="/admin/speech-practice" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-violet-700 px-4 text-sm font-bold text-white">Open Speech Practice Library</a>
          </div>}
      </div>
    </main>
  );
}
