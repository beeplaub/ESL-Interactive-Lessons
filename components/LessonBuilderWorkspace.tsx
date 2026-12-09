"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Activity, AlignCenter, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, CheckCircle2, Copy, Eye, GripVertical, Headphones, Library, Mic2, Monitor, PenLine, Plus, Printer, Redo2, RefreshCw, Search, Settings, SlidersHorizontal, Smartphone, Tablet, Target, Trash2, Undo2, X, ChevronRight, RotateCcw } from "lucide-react";
import {
  addBuilderSlideAt,
  addLessonBlock,
  addLessonSlideActivity,
  copySlideActivityToSlide,
  deleteBuilderSlide,
  deleteLessonBlock,
  duplicateBuilderSlide,
  moveBuilderSlide,
  moveBuilderSlideToPosition,
  moveLessonBlock,
  moveOrCopySlideActivityToSlide,
  permanentlyDeleteBuilderSlide,
  reorderLessonBlocks,
  reorderBuilderSlides,
  restoreBuilderSlide,
  seedAllActivitiesReferenceLesson,
  updateBuilderSlide,
  updateLessonBlock,
  updateLessonBuilderDetails,
  updateLessonPlayerSettings,
  updateLessonStatus,
  getLessonPublishState,
  publishLessonAsOnly
} from "@/app/admin/lessons/actions";
import { Sparkles, Loader2 } from "lucide-react";
import { generateLessonDraftAction, insertDraftIntoLessonAction } from "@/app/admin/lessons/aiActions";
import { InLessonActivitiesEditor } from "@/components/InLessonActivitiesEditor";
import AiActivityGeneratorModal from "@/components/AiActivityGeneratorModal";
import { LessonActivityPanel } from "@/components/LessonActivityPanel";
import { LessonBlockPreview } from "@/components/LessonBlockPreview";
import { CalloutLanguageFields } from "@/components/CalloutLanguageFields";
import { BilingualBlockFields } from "@/components/BilingualBlockFields";
import { BlockBackgroundColorPicker } from "@/components/BlockBackgroundColorPicker";
import { SavedBlockBackgroundColorsProvider } from "@/components/SavedBlockBackgroundColors";
import { LessonAssessmentMetadataEditor } from "@/components/AssessmentMetadataEditor";
import { LessonOutcomeManager } from "@/components/LessonOutcomeManager";
import { SlideNarrationRecorder } from "@/components/SlideNarrationRecorder";
import { BlockMediaUploader } from "@/components/BlockMediaUploader";
import { MediaRecorderInput } from "@/components/MediaRecorderInput";
import { ReadingPassageAudioControls } from "@/components/ReadingPassageAudioControls";
import { CONTENT_LEVELS } from "@/lib/levels";
import type { LessonOutcome } from "@/types/obe.types";
import type { Json } from "@/types/database.types";
import { useDeleteConfirm } from "@/components/DeleteConfirmModal";
import { DeleteButton } from "@/components/DeleteButton";
import { LESSON_ACTIVITY_CATALOG, LESSON_ACTIVITY_SKILLS, type LessonActivitySkill, lessonActivityDefinition } from "@/lib/lessonActivityCatalog";
import { BuilderModalLayer } from "@/components/BuilderModalLayer";
import { BuilderTextToolbar } from "@/components/BuilderTextToolbar";
import { BuilderDevicePreviewFrame, type BuilderPreviewDevice } from "@/components/BuilderDevicePreviewFrame";
import { DialogueVoiceoverEditor } from "@/components/DialogueVoiceoverEditor";
import { BilingualFieldEditor } from "@/components/BilingualBlockFields";
import { ModernTableGrid, type TableMergeRegion } from "@/components/ModernTableGrid";
import { FlashcardAudioGenerator } from "@/components/FlashcardAudioGenerator";
import { useVoiceGenerationPreferences } from "@/components/voiceGenerationPreferences";
import { SystemLessonGate } from "@/components/BuilderLessonPlayer";
import { resolveLessonPlayerSteps, type LessonTemplate } from "@/lib/lessonTemplates";

const blockTypes = [
  "HEADING", "TEXT", "BULLETS", "INSTRUCTION", "REVIEW_CHECKLIST", "QUOTE", "CALLOUT", "STICKY_NOTE", "CLUES",
  "IMAGE", "IMAGE_TEXT", "IMAGE_ANNOTATION", "AUDIO", "VIDEO", "DIVIDER", "SPACE",
  "VOCABULARY", "GRAMMAR", "READING", "DIALOGUE",
  "FLASHCARD", "TABLE", "COMMON_MISTAKE", "CONTRAST_PAIR", "IMAGE_PAIR", "TONGUE_TWISTER", "STEPS"
] as const;

const levelOptions = CONTENT_LEVELS;

type Lesson = {
  id: string; title: string; subtitle: string | null; description: string | null;
  topic: string; category: string | null; level: string; status: "DRAFT" | "PUBLISHED";
  thumbnail_path: string | null; cover_image_path: string | null;
  duration_minutes: number | null; estimated_completion_minutes: number | null; timer_minutes: number | null;
  lesson_template?: "LAP" | "LTP" | "LO" | "PO";
  autoplay_enabled?: boolean;
  autoplay_mode?: "FIXED_DURATION" | "NARRATION_DURATION";
  autoplay_duration_seconds?: number;
};

type PhaseItem = { id: string; lesson_id: string; slide_id: string; phase: "LEARN" | "PRACTICE"; position: number };
type PracticeLink = { lesson_id: string; practice_item_id: string; learn_item_id: string };

type Slide = {
  id: string; slide_number: number; title: string;
  section_label: string | null; raw_text: string;
  content_order?: "LEARN_FIRST" | "PRACTICE_FIRST" | null;
  require_practice_before_learn?: boolean | null;
};

type TrashedSlide = Pick<Slide, "id" | "slide_number" | "title" | "section_label"> & { deleted_at: string | null };

type LessonBlock = {
  id: string; lesson_id: string; slide_id: string;
  position: number; block_type: string; content: Json;
};

type ReadingGlossaryEntry = {
  word: string;
  meaning: string;
  bengaliMeaning: string;
  ipa: string;
  wordClass: string;
  example: string;
  note: string;
};

type ReadingSentencePair = { id: string; original: string; translation: string };
type ReadingPairingMode = "sentence" | "line";

type Activity = {
  id: string; lesson_id: string; slide_id: string | null;
  slide_number: number; activity_type: string; activity_data: Json | null;
  needs_review: boolean; raw_text: string | null;
  slides?: { title?: string | null; slide_number?: number | null } | null;
};

type ObeData = {
  lessonOutcomes: LessonOutcome[];
  courses: Array<{ id: string; title: string; status: string; cover_image_path?: string | null; thumbnail_path?: string | null }>;
  courseSections: Array<{ id: string; course_id: string; title: string; position: number }>;
  placements: Array<{
    id: string;
    course_id: string;
    section_id: string | null;
    position: number;
    assessment_weight: number;
    courses?: { title?: string | null; cover_image_path?: string | null; thumbnail_path?: string | null } | null;
    course_sections?: { title?: string | null } | null;
  }>;
  courseOutcomes: Array<{ id: string; course_id: string; code: string; outcome: string }>;
  outcomeMappings: Array<{
    course_item_id: string;
    lesson_outcome_id: string;
    course_outcome_id: string;
    contribution_weight: number;
  }>;
  skills: Array<{ id: string; parent_id: string | null; name: string; slug: string }>;
  learningTargets: Array<{ id: string; target_type: string; label: string; review_state?: string }>;
  targetSkillMappings: Array<{ learning_target_id: string; skill_id: string; is_primary: boolean }>;
  targetCategoryMappings: Array<{ learning_target_id: string; taxonomy_node_id: string }>;
  categories: Array<{ id: string; skill_id: string; name: string; slug: string; status: string }>;
  actionComponents: Array<{ id: string; slug: string; name: string; definition: string; evidence_mode: string; status: string; review_state: string }>;
  actionSkillMappings: Array<{ action_id: string; skill_id: string }>;
  assessmentItems: Array<{
    id: string;
    lesson_activity_id: string | null;
    source_item_key: string;
    lesson_outcome_id: string | null;
    max_points: number;
    analytical_weight: number;
  }>;
  assessmentSkills: Array<{ assessment_item_id: string; skill_id: string; is_primary: boolean }>;
  assessmentTargets: Array<{ assessment_item_id: string; learning_target_id: string }>;
  assessmentTargetActions: Array<{ assessment_item_id: string; learning_target_id: string; action_id: string; scope_key: string; scope_text: string | null; mapping_status: string }>;
};

type Props = { lesson: Lesson; slides: Slide[]; phaseItems?: PhaseItem[]; practiceLinks?: PracticeLink[]; trashedSlides?: TrashedSlide[]; blocks: LessonBlock[]; activities: Activity[]; obe?: ObeData; isAdmin?: boolean; practiceModuleMode?: boolean };
type BuilderMode = "SLIDE" | "LEARN" | "PRACTICE";
type BuilderEditable = HTMLInputElement | HTMLTextAreaElement;
type BuilderTextSnapshot = { value: string; selectionStart: number | null; selectionEnd: number | null };
type BuilderTextHistory = { undo: BuilderTextSnapshot[]; redo: BuilderTextSnapshot[]; current: BuilderTextSnapshot };

function LessonPublishControl({ lesson }: { lesson: Lesson }) {
  const [onlyTemplate, setOnlyTemplate] = useState<"LO" | "PO" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const published = lesson.status === "PUBLISHED";

  function publish() {
    setError(null);
    startTransition(async () => {
      try {
        const outcome = await getLessonPublishState(lesson.id);
        if (outcome.state === "EMPTY") { setError("Add Learn or Practice content before publishing."); return; }
        if (outcome.state === "LEARN_ONLY") { setOnlyTemplate("LO"); return; }
        if (outcome.state === "PRACTICE_ONLY") { setOnlyTemplate("PO"); return; }
        await updateLessonStatus(lesson.id, "PUBLISHED");
      } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not publish this lesson."); }
    });
  }

  return <>
    <button type="button" onClick={() => published ? startTransition(async () => { try { await updateLessonStatus(lesson.id, "DRAFT"); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not unpublish this lesson."); } }) : publish()} disabled={isPending} className={`inline-flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-black disabled:opacity-50 ${published ? "border border-white/15 text-white/80 hover:bg-white/10" : "bg-[var(--br-brand)] text-on-dark"}`}>
      {isPending ? "Saving…" : published ? "Unpublish" : "Publish lesson"}
    </button>
    {error ? <div role="alert" className="fixed bottom-5 left-1/2 z-[90] -translate-x-1/2 rounded-xl bg-[var(--br-danger)] px-4 py-3 text-sm font-bold text-white shadow-xl">{error}<button type="button" onClick={() => setError(null)} className="ml-3 underline">Dismiss</button></div> : null}
    {onlyTemplate ? <BuilderModalLayer label={`Publish as ${onlyTemplate}`}>
      <section className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl"><p className="text-[10px] font-black uppercase tracking-[.14em] text-[var(--br-brand)]">One content type</p><h2 className="mt-2 text-xl font-black text-ink">Publish as {onlyTemplate === "LO" ? "Learn Only" : "Practice Only"}?</h2><p className="mt-2 text-sm leading-6 text-[var(--br-text-muted)]">{onlyTemplate === "LO" ? "This lesson has Learn content and no Practice. It will be published as Learn only." : "This lesson has Practice content and no Learn. It will be published as Practice only."} Learners will see the lesson normally.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setOnlyTemplate(null)} className="rounded-lg border border-[var(--br-border)] px-4 py-2 text-sm font-bold">Return to builder</button><button type="button" disabled={isPending} onClick={() => startTransition(async () => { try { await publishLessonAsOnly(lesson.id, onlyTemplate); setOnlyTemplate(null); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not publish this lesson."); setOnlyTemplate(null); } })} className="rounded-lg bg-[var(--br-action)] px-4 py-2 text-sm font-black text-on-dark">Confirm and publish</button></div></section>
    </BuilderModalLayer> : null}
  </>;
}

function PreviewDeviceControl({ value, onChange, dark = false }: {
  value: BuilderPreviewDevice;
  onChange: (device: BuilderPreviewDevice) => void;
  dark?: boolean;
}) {
  const options = [
    { value: "DESKTOP" as const, label: "Desktop preview", icon: Monitor },
    { value: "TABLET" as const, label: "Tablet preview", icon: Tablet },
    { value: "MOBILE" as const, label: "Mobile preview", icon: Smartphone },
  ];

  return (
    <div className={`inline-flex rounded-lg border p-1 ${dark ? "border-white/15 bg-white/5" : "border-[var(--br-border)] bg-[var(--br-surface-muted)]"}`} aria-label="Preview device">
      {options.map(({ value: device, label, icon: Icon }) => (
        <button
          key={device}
          type="button"
          onClick={() => onChange(device)}
          className={`grid size-8 place-items-center rounded-md transition ${value === device ? (dark ? "bg-white text-[var(--br-brand)] shadow-sm" : "bg-surface text-[var(--br-brand)] shadow-sm") : (dark ? "text-white/55 hover:text-white" : "text-[var(--br-text-muted)] hover:text-ink")}`}
          aria-label={label}
          title={label}
          aria-pressed={value === device}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

function asRecord(value: Json | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown) { return typeof value === "string" ? value : ""; }

function lines(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item)).join("\n") : "";
}

function renumberSlides(slides: Slide[]) {
  return slides.map((slide, index) => ({ ...slide, slide_number: index + 1 }));
}

function SubmitButton({ label }: { label: string }) {
  return (
    <button className="rounded-md bg-moss px-4 py-2 text-sm font-semibold text-on-dark disabled:opacity-60">
      {label}
    </button>
  );
}

function isBuilderEditable(target: EventTarget | null): target is BuilderEditable {
  if (target instanceof HTMLTextAreaElement) return true;
  if (!(target instanceof HTMLInputElement)) return false;
  return !["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"].includes(target.type);
}

function textSnapshot(element: BuilderEditable): BuilderTextSnapshot {
  return {
    value: element.value,
    selectionStart: element.selectionStart,
    selectionEnd: element.selectionEnd,
  };
}

function sameTextSnapshot(left: BuilderTextSnapshot, right: BuilderTextSnapshot) {
  return left.value === right.value
    && left.selectionStart === right.selectionStart
    && left.selectionEnd === right.selectionEnd;
}

function setNativeTextValue(element: BuilderEditable, value: string) {
  const prototype = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  setter?.call(element, value);
}

function useBuilderTextHistory() {
  const historiesRef = useRef(new WeakMap<BuilderEditable, BuilderTextHistory>());
  const lastEditedRef = useRef<BuilderEditable | null>(null);
  const applyingRef = useRef(false);
  const [, refreshControls] = useState(0);
  const refreshQueuedRef = useRef(false);

  const scheduleControlsRefresh = useCallback(() => {
    if (refreshQueuedRef.current) return;
    refreshQueuedRef.current = true;
    queueMicrotask(() => {
      refreshQueuedRef.current = false;
      refreshControls((version) => version + 1);
    });
  }, []);

  const ensureHistory = useCallback((element: BuilderEditable) => {
    let history = historiesRef.current.get(element);
    if (!history) {
      history = { undo: [], redo: [], current: textSnapshot(element) };
      historiesRef.current.set(element, history);
    }
    return history;
  }, []);

  const apply = useCallback((command: "undo" | "redo") => {
    const element = lastEditedRef.current;
    if (!element || !element.isConnected) return false;
    const history = ensureHistory(element);
    const source = command === "undo" ? history.undo : history.redo;
    const destination = command === "undo" ? history.redo : history.undo;
    const next = source.pop();
    if (!next) return false;

    destination.push(textSnapshot(element));
    applyingRef.current = true;
    setNativeTextValue(element, next.value);
    element.focus({ preventScroll: true });
    try { element.setSelectionRange(next.selectionStart, next.selectionEnd); } catch { /* Number inputs do not expose a selection range. */ }
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: command === "undo" ? "historyUndo" : "historyRedo" }));
    applyingRef.current = false;
    history.current = textSnapshot(element);
    scheduleControlsRefresh();
    return true;
  }, [ensureHistory, scheduleControlsRefresh]);

  useEffect(() => {
    function rememberFocus(event: FocusEvent) {
      if (!isBuilderEditable(event.target)) return;
      lastEditedRef.current = event.target;
      ensureHistory(event.target);
      scheduleControlsRefresh();
    }

    function rememberInput(event: Event) {
      if (applyingRef.current || !isBuilderEditable(event.target)) return;
      const element = event.target;
      const history = ensureHistory(element);
      const next = textSnapshot(element);
      if (!sameTextSnapshot(history.current, next)) {
        history.undo.push(history.current);
        if (history.undo.length > 100) history.undo.shift();
        history.redo = [];
        history.current = next;
      }
      lastEditedRef.current = element;
      // React's controlled input handler must commit first. Refreshing this
      // parent during capture resets the field to its previous value.
      scheduleControlsRefresh();
    }

    function handleKeyboard(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "z") return;
      if (!isBuilderEditable(event.target)) return;
      lastEditedRef.current = event.target;
      const handled = apply(event.shiftKey ? "redo" : "undo");
      if (handled) event.preventDefault();
    }

    document.addEventListener("focusin", rememberFocus, true);
    document.addEventListener("input", rememberInput);
    document.addEventListener("keydown", handleKeyboard, true);
    return () => {
      document.removeEventListener("focusin", rememberFocus, true);
      document.removeEventListener("input", rememberInput);
      document.removeEventListener("keydown", handleKeyboard, true);
    };
  }, [apply, ensureHistory, scheduleControlsRefresh]);

  const activeHistory = lastEditedRef.current && lastEditedRef.current.isConnected
    ? historiesRef.current.get(lastEditedRef.current)
    : null;

  return {
    undo: () => apply("undo"),
    redo: () => apply("redo"),
    canUndo: Boolean(activeHistory?.undo.length),
    canRedo: Boolean(activeHistory?.redo.length),
  };
}

function BuilderHeaderUndoRedo({ undo, redo, canUndo, canRedo }: {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-[var(--br-border)] bg-surface shadow-sm" aria-label="Text history controls">
      <button type="button" title="Undo text change (Ctrl/Command Z)" aria-label="Undo text change" disabled={!canUndo} onMouseDown={(event) => event.preventDefault()} onClick={undo} className="grid size-9 place-items-center text-[var(--br-brand)] hover:bg-[var(--br-surface-muted)] disabled:cursor-not-allowed disabled:opacity-35">
        <Undo2 size={16} />
      </button>
      <button type="button" title="Redo text change (Ctrl/Command Shift Z)" aria-label="Redo text change" disabled={!canRedo} onMouseDown={(event) => event.preventDefault()} onClick={redo} className="grid size-9 place-items-center border-l border-[var(--br-border)] text-[var(--br-brand)] hover:bg-[var(--br-surface-muted)] disabled:cursor-not-allowed disabled:opacity-35">
        <Redo2 size={16} />
      </button>
    </div>
  );
}

function AddSlideModal({
  lessonId, afterSlideNumber, onClose, onBusy, onAdded, onOptimisticAdd,
}: {
  lessonId: string; afterSlideNumber: number; onClose: () => void; onBusy: (msg: string) => void; onAdded: (slideId: string) => void;
  onOptimisticAdd: (afterSlideNumber: number, title: string, sectionLabel: string) => string;
}) {
  const [title, setTitle] = useState("");
  const [sectionLabel, setSectionLabel] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit() {
    onBusy("Adding slide...");
    const optimisticId = onOptimisticAdd(afterSlideNumber, title, sectionLabel);
    onAdded(optimisticId);
    onClose();
    startTransition(async () => {
      const newSlideId = await addBuilderSlideAt(lessonId, afterSlideNumber, title, sectionLabel);
      if (newSlideId) { onAdded(newSlideId); }
    });
  }

  return (
    <BuilderModalLayer label={`Add slide after ${afterSlideNumber}`}>
      <div className="w-full max-w-md rounded-xl bg-surface p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Add slide after #{afterSlideNumber}</h2>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-1.5 hover:bg-black/5"><X size={16} /></button>
        </div>
        <div className="mt-4 grid gap-3">
          <label className="text-sm font-medium">
            Slide title
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Present Perfect" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
          </label>
          <label className="text-sm font-medium">
            Section label <span className="font-normal text-[var(--br-text-muted)]">(optional)</span>
            <input value={sectionLabel} onChange={(e) => setSectionLabel(e.target.value)} placeholder="e.g. Grammar, Vocabulary, Reading\u2026" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5">Cancel</button>
            <button type="button" onClick={submit} disabled={!title.trim() || isPending} className="rounded-md bg-moss px-4 py-2 text-sm font-semibold text-on-dark disabled:opacity-50">
              {isPending ? "Adding\u2026" : "Add slide"}
            </button>
          </div>
        </div>
      </div>
    </BuilderModalLayer>
  );
}

function DuplicateSlideModal({
  lessonId, sourceSlide, onClose, onBusy, onDuplicated, onOptimisticDuplicate
}: {
  lessonId: string; sourceSlide: Slide; onClose: () => void; onBusy: (msg: string) => void;
  onDuplicated: (slideId: string) => void; onOptimisticDuplicate: (sourceSlide: Slide, afterSlideNumber: number) => string;
}) {
  const [isPending, startTransition] = useTransition();

  function submit() {
    onBusy("Duplicating slide...");
    const insertAfter = sourceSlide.slide_number;
    const optimisticId = onOptimisticDuplicate(sourceSlide, insertAfter);
    onDuplicated(optimisticId);
    onClose();
    startTransition(async () => {
      const newSlideId = await duplicateBuilderSlide(lessonId, sourceSlide.id, insertAfter);
      if (newSlideId) { onDuplicated(newSlideId); }
    });
  }

  return (
    <BuilderModalLayer label="Duplicate slide">
      <div className="w-full max-w-md rounded-xl bg-surface p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="text-lg font-semibold">Duplicate slide</h2><p className="mt-1 text-sm text-[var(--br-text-muted)]">A full copy will appear immediately after this slide.</p></div>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-1.5 hover:bg-black/5"><X size={16} /></button>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5">Cancel</button>
          <button type="button" onClick={submit} disabled={isPending} className="rounded-md bg-moss px-4 py-2 text-sm font-semibold text-on-dark disabled:opacity-50">
            {isPending ? "Duplicating..." : "Duplicate"}
          </button>
        </div>
      </div>
    </BuilderModalLayer>
  );
}

function SlideTrashModal({ lessonId, slides, onClose, onRestored, onBusy }: {
  lessonId: string; slides: TrashedSlide[]; onClose: () => void; onRestored: (slideId: string) => void; onBusy: (message: string) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  function restore(slideId: string) {
    setRestoringId(slideId);
    onBusy("Restoring slide...");
    startTransition(async () => {
      const restoredId = await restoreBuilderSlide(lessonId, slideId);
      if (restoredId) onRestored(restoredId);
      setRestoringId(null);
    });
  }

  function permanentlyRemove(slide: TrashedSlide) {
    if (!window.confirm(`Permanently delete “${slide.title}”? This removes its blocks, activities, and related learner evidence. This cannot be undone.`)) return;
    setRemovingId(slide.id);
    onBusy("Permanently deleting slide...");
    startTransition(async () => {
      try {
        const result = await permanentlyDeleteBuilderSlide(lessonId, slide.id);
        if (result.success) setHiddenIds((current) => [...current, slide.id]);
        else window.alert(result.error || "The slide could not be permanently deleted.");
      } catch (error) {
        window.alert(error instanceof Error ? error.message : "The slide could not be permanently deleted.");
      } finally {
        setRemovingId(null);
      }
    });
  }

  const visibleSlides = slides.filter((slide) => !hiddenIds.includes(slide.id));

  return (
    <BuilderModalLayer label="Slide trash">
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-auto rounded-xl bg-surface p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="text-lg font-semibold">Slide trash</h2><p className="mt-1 text-sm text-[var(--br-text-muted)]">Restoring a slide brings back its blocks, activity, and saved learner evidence.</p></div>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-1.5 hover:bg-black/5"><X size={16} /></button>
        </div>
        {visibleSlides.length ? <div className="mt-4 grid gap-2">
          {visibleSlides.map((slide) => <div key={slide.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-[var(--br-border)] p-3">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{slide.title}</p><p className="mt-0.5 text-xs text-[var(--br-text-muted)]">{slide.section_label || "Untitled section"}</p></div>
            <button type="button" disabled={isPending} onClick={() => restore(slide.id)} className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-moss/25 px-3 py-1.5 text-xs font-semibold text-moss hover:bg-moss/5 disabled:opacity-50">
              <RotateCcw size={14} /> {restoringId === slide.id ? "Restoring..." : "Restore"}
            </button>
            <button type="button" disabled={isPending} onClick={() => permanentlyRemove(slide)} className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-coral/30 px-3 py-1.5 text-xs font-semibold text-coral hover:bg-coral/10 disabled:opacity-50">
              <Trash2 size={14} /> {removingId === slide.id ? "Deleting..." : "Delete forever"}
            </button>
          </div>)}
        </div> : <div className="mt-5 rounded-lg border border-dashed border-[var(--br-border)] bg-surface-muted p-8 text-center text-sm text-[var(--br-text-muted)]">No deleted slides in this lesson.</div>}
      </div>
    </BuilderModalLayer>
  );
}

function AiGeneratorModal({
  lesson,
  obe,
  onClose,
  onBusy,
  onComplete,
}: {
  lesson: Lesson;
  obe?: ObeData;
  onClose: () => void;
  onBusy: (msg: string | null) => void;
  onComplete: () => void;
}) {
  const [topic, setTopic] = useState(lesson.topic || "");
  const [level, setLevel] = useState(lesson.level || "B1");
  const [outcomes, setOutcomes] = useState(() => {
    if (obe?.lessonOutcomes) {
      return obe.lessonOutcomes.map((o) => o.outcome).join(", ");
    }
    return "Develop vocabulary and reading comprehension.";
  });
  const [style, setStyle] = useState("Communicative ESL");
  const [slideCount, setSlideCount] = useState(6);

  const [phase, setPhase] = useState<"form" | "loading" | "preview">("form");
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftContent, setDraftContent] = useState<any | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setPhase("loading");
    setError(null);

    const formData = new FormData();
    formData.append("topic", topic);
    formData.append("level", level);
    formData.append("outcomes", outcomes);
    formData.append("style", style);
    formData.append("slideCount", String(slideCount));

    startTransition(async () => {
      try {
        const result = await generateLessonDraftAction(formData);
        if (result.draftContent) {
          setDraftId(result.draftId);
          setDraftContent(result.draftContent);
          setPhase("preview");
        } else {
          throw new Error("No content generated.");
        }
      } catch (err: any) {
        setError(err.message || "Failed to generate lesson draft.");
        setPhase("form");
      }
    });
  }

  function handleInsert() {
    if (!draftId) return;
    onBusy("Inserting generated slides...");
    onClose();
    startTransition(async () => {
      try {
        await insertDraftIntoLessonAction(draftId, lesson.id);
        onBusy(null);
        onComplete();
      } catch (err: any) {
        alert(err.message || "Failed to insert draft.");
        onBusy(null);
      }
    });
  }

  return (
    <BuilderModalLayer label="Generate lesson with AI">
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-surface shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--br-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="text-moss size-5" />
            <h2 className="text-lg font-semibold">Generate Lesson with Gemini</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-1.5 hover:bg-black/5">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {phase === "form" && (
            <form onSubmit={handleGenerate} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Topic
                  <input
                    required
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Ordering Food at a Restaurant"
                    className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm font-medium">
                  CEFR Level
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
                  >
                    {levelOptions.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="text-sm font-medium">
                Target Outcomes
                <textarea
                  required
                  value={outcomes}
                  onChange={(e) => setOutcomes(e.target.value)}
                  placeholder="What should the learners achieve?"
                  className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm min-h-[80px]"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Teaching Style
                  <input
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    placeholder="e.g. Communicative ESL, Gamified"
                    className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-sm font-medium">
                  Slide Count
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={slideCount}
                    onChange={(e) => setSlideCount(Math.max(1, parseInt(e.target.value) || 6))}
                    className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
                  />
                </label>
              </div>

              {error && <p className="text-xs font-medium text-red-600">{error}</p>}

              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-moss px-5 py-2 text-sm font-semibold text-on-dark hover:bg-moss/90"
                >
                  <Sparkles size={14} /> Generate Draft
                </button>
              </div>
            </form>
          )}

          {phase === "loading" && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="animate-spin text-moss size-10 mb-4" />
              <h3 className="text-base font-semibold">Gemini is drafting your lesson...</h3>
              <p className="mt-1 text-sm text-[var(--br-text-muted)] max-w-sm">
                Generating level-appropriate vocabulary, grammar tips, readings, and interactive activities.
              </p>
            </div>
          )}

          {phase === "preview" && draftContent && (
            <div className="grid gap-4">
              <div className="rounded-md bg-surface-muted border border-[var(--br-border)] p-4">
                <h3 className="font-semibold text-moss">{draftContent.title || "Untitled Lesson"}</h3>
                <p className="text-xs text-[var(--br-text-muted)] mt-0.5">{draftContent.topic} · Level {draftContent.level}</p>
                <p className="text-xs text-[var(--br-text-muted)] mt-2 italic">{draftContent.description}</p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--br-text-muted)]">Generated Slides</p>
                {(draftContent.slides || []).map((s: any, idx: number) => (
                  <div key={idx} className="rounded-md border border-[var(--br-border)] p-3 bg-surface hover:border-[var(--br-border)] transition-all">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-moss bg-moss/10 px-1.5 py-0.5 rounded">
                          Slide {s.slide_number}
                        </span>
                        <h4 className="text-sm font-semibold mt-1">{s.title}</h4>
                        {s.section_label && <p className="text-xs text-[var(--br-text-muted)]">{s.section_label}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[var(--br-text-muted)]">{(s.blocks || []).length} Visual Blocks</p>
                        <p className="text-xs text-[var(--br-text-muted)]">{(s.activities || []).length} Activities</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-between gap-2 border-t border-[var(--br-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setPhase("form")}
                  className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5"
                >
                  Regenerate / Adjust
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleInsert}
                    className="rounded-md bg-moss px-5 py-2 text-sm font-semibold text-on-dark hover:bg-moss/90"
                  >
                    Merge to Lesson
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </BuilderModalLayer>
  );
}

export function LessonBuilderWorkspace({ lesson, slides, phaseItems = [], practiceLinks = [], trashedSlides = [], blocks, activities, obe, isAdmin = false, practiceModuleMode = false }: Props) {
  const textHistory = useBuilderTextHistory();
  const [localSlides, setLocalSlides] = useState(slides);
  const [selectedSlideId, setSelectedSlideId] = useState(() => {
    if (typeof window === "undefined") return slides[0]?.id ?? "";
    const saved = window.localStorage.getItem(`brenup-builder-slide:${lesson.id}`);
    return saved && slides.some((slide) => slide.id === saved) ? saved : slides[0]?.id ?? "";
  });
  const [isMetadataOpen, setIsMetadataOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<BuilderMode>("LEARN");
  const template = lesson.lesson_template ?? "LAP";
  const courseImagePath = obe?.placements.find((placement) => placement.courses?.cover_image_path || placement.courses?.thumbnail_path)?.courses;
  const lessonImagePath = lesson.cover_image_path || lesson.thumbnail_path;
  const gateImagePath = lessonImagePath || courseImagePath?.cover_image_path || courseImagePath?.thumbnail_path || null;
  const courseFeatureImageUrl = gateImagePath
    ? /^https?:\/\//i.test(gateImagePath) ? gateImagePath : gateImagePath.startsWith("/") ? gateImagePath : `/${gateImagePath}`
    : null;
  const [previewDevice, setPreviewDevice] = useState<BuilderPreviewDevice>("DESKTOP");
  const [isLessonPreviewOpen, setIsLessonPreviewOpen] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [draggedSlideId, setDraggedSlideId] = useState<string | null>(null);
  const [addAfter, setAddAfter] = useState<number | null>(null);
  const [duplicateSlide, setDuplicateSlide] = useState<Slide | null>(null);
  const [isSlideTrashOpen, setIsSlideTrashOpen] = useState(false);
  const [isReordering, startReorderTransition] = useTransition();
  const [isSeedingReference, startSeedReferenceTransition] = useTransition();
  const { confirmDelete } = useDeleteConfirm();
  const timelineRef = useRef<HTMLDivElement>(null);
  const selectedTimelineItemRef = useRef<HTMLDivElement>(null);
  const optimisticSelectionsRef = useRef(new Map<string, Pick<Slide, "title" | "section_label" | "slide_number">>());

  // Never flash back to slide one while an optimistic add/duplicate is being
  // reconciled with the server-generated slide id.
  const selectedSlide = localSlides.find((s) => s.id === selectedSlideId) ?? (selectedSlideId.startsWith("optimistic-slide-") ? null : localSlides[0] ?? null);
  const selectedIndex = selectedSlide ? localSlides.findIndex((s) => s.id === selectedSlide.id) : -1;
  const authoringSlides = localSlides;
  const previewMode: "LEARN" | "PRACTICE" = builderMode === "PRACTICE" ? "PRACTICE" : "LEARN";

  const blocksBySlide = useMemo(() => {
    const map = new Map<string, LessonBlock[]>();
    for (const block of blocks) map.set(block.slide_id, [...(map.get(block.slide_id) ?? []), block]);
    return map;
  }, [blocks]);

  const selectedBlocks = selectedSlide ? blocksBySlide.get(selectedSlide.id) ?? [] : [];
  const selectedActivities = selectedSlide ? activities.filter((a) => a.slide_id === selectedSlide.id) : [];

  function seedReferenceLesson() {
    setBusyMessage("Adding activity reference slides...");
    startSeedReferenceTransition(async () => {
      try {
        await seedAllActivitiesReferenceLesson(lesson.id);
        window.location.reload();
      } catch (error) {
        setBusyMessage(error instanceof Error ? error.message : "Could not add the activity reference slides.");
      }
    });
  }

  function selectRelative(direction: -1 | 1) {
    if (selectedIndex < 0) return;
    const next = localSlides[selectedIndex + direction];
    if (next) selectSlide(next.id);
  }

  const selectSlide = useCallback((slideId: string) => {
    setSelectedSlideId(slideId);
    if (typeof window !== "undefined") window.localStorage.setItem(`brenup-builder-slide:${lesson.id}`, slideId);
  }, [lesson.id]);

  useEffect(() => {
    setLocalSlides(slides);
    const intended = optimisticSelectionsRef.current.get(selectedSlideId);
    if (!intended) return;
    const persisted = slides.find((slide) => (
      slide.slide_number === intended.slide_number
      && slide.title === intended.title
      && slide.section_label === intended.section_label
    ));
    if (persisted) {
      optimisticSelectionsRef.current.delete(selectedSlideId);
      selectSlide(persisted.id);
    }
  }, [slides, selectedSlideId, selectSlide]);

  function reorderSlideCards(targetSlideId: string) {
    if (!draggedSlideId || draggedSlideId === targetSlideId || isReordering) return;
    const orderedIds = localSlides.map((s) => s.id);
    const from = orderedIds.indexOf(draggedSlideId);
    const to = orderedIds.indexOf(targetSlideId);
    if (from < 0 || to < 0) return;
    const next = [...orderedIds];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setLocalSlides((current) => renumberSlides(next.map((id) => current.find((slide) => slide.id === id)).filter(Boolean) as Slide[]));
    selectSlide(draggedSlideId);
    setBusyMessage("Reordering slides...");
    startReorderTransition(async () => { await reorderBuilderSlides(lesson.id, next); });
  }

  function optimisticAddSlide(afterSlideNumber: number, title: string, sectionLabel: string) {
    const id = `optimistic-slide-${Date.now()}`;
    setLocalSlides((current) => {
      const nextSlide: Slide = { id, slide_number: afterSlideNumber + 1, title: title.trim() || "New Slide", section_label: sectionLabel.trim() || null, raw_text: "" };
      optimisticSelectionsRef.current.set(id, nextSlide);
      const foundIndex = current.findIndex((slide) => slide.slide_number > afterSlideNumber);
      const insertIndex = foundIndex === -1 ? current.length : Math.max(0, foundIndex);
      const next = [...current];
      next.splice(insertIndex, 0, nextSlide);
      return renumberSlides(next);
    });
    return id;
  }

  function optimisticDuplicateSlide(sourceSlide: Slide, afterSlideNumber: number) {
    const id = `optimistic-slide-${Date.now()}`;
    setLocalSlides((current) => {
      const nextSlide: Slide = { ...sourceSlide, id, slide_number: afterSlideNumber + 1, title: `${sourceSlide.title} copy` };
      optimisticSelectionsRef.current.set(id, nextSlide);
      const foundIndex = current.findIndex((slide) => slide.slide_number > afterSlideNumber);
      const insertIndex = foundIndex === -1 ? current.length : Math.max(0, foundIndex);
      const next = [...current];
      next.splice(insertIndex, 0, nextSlide);
      return renumberSlides(next);
    });
    return id;
  }

  function optimisticMoveSlide(slideId: string, direction: -1 | 1) {
    const currentIndex = localSlides.findIndex((slide) => slide.id === slideId);
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= localSlides.length) return;
    const next = [...localSlides];
    [next[currentIndex], next[nextIndex]] = [next[nextIndex], next[currentIndex]];
    setLocalSlides(renumberSlides(next));
    selectSlide(slideId);
    setBusyMessage("Moving slide...");
    startReorderTransition(async () => { await moveBuilderSlide(lesson.id, slideId, direction === -1 ? "up" : "down"); });
  }

  function optimisticDeleteSlide(slideId: string) {
    confirmDelete({
      title: "Move this slide to trash?",
      message: "Its blocks, activity, and learner evidence stay safe until you restore it.",
      isSoftDelete: true,
      onConfirm: async () => {
        const currentIndex = localSlides.findIndex((slide) => slide.id === slideId);
        const next = renumberSlides(localSlides.filter((slide) => slide.id !== slideId));
        setLocalSlides(next);
        const nextSelected = next[Math.min(currentIndex, next.length - 1)] ?? next[0] ?? null;
        if (nextSelected) selectSlide(nextSelected.id);
        setBusyMessage("Deleting slide...");
        startReorderTransition(async () => { await deleteBuilderSlide(lesson.id, slideId); });
      }
    });
  }

  useEffect(() => { setBusyMessage(null); }, [lesson.status, localSlides.length, blocks.length, activities.length, selectedSlide?.title]);
  useEffect(() => { if (!selectedSlide && localSlides[0]) selectSlide(localSlides[0].id); }, [selectedSlide, localSlides, selectSlide]);
  useEffect(() => { if (!busyMessage) return; const t = window.setTimeout(() => setBusyMessage(null), 3500); return () => window.clearTimeout(t); }, [busyMessage]);
  useEffect(() => {
    const timer = window.setTimeout(() => { selectedTimelineItemRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" }); }, 80);
    return () => window.clearTimeout(timer);
  }, [selectedSlideId, localSlides.length]);

  return (
    <main
      className="lesson-builder-ui mx-auto max-w-[1800px] overflow-x-hidden px-1.5 py-3 sm:px-3 sm:py-4"
      onSubmitCapture={(event) => {
        const form = event.target instanceof HTMLFormElement ? event.target : null;
        setBusyMessage(form?.dataset.busyMessage || "Applying changes...");
      }}
    >
      {busyMessage && (
        <div className="fixed bottom-4 left-1/2 z-[60] max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-moss/20 bg-surface px-4 py-2 shadow-2xl">
          <div className="flex items-center gap-2">
            <span className="relative flex size-5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-moss/30" />
              <span className="relative inline-flex size-5 rounded-full bg-moss" />
            </span>
            <p className="text-sm font-semibold text-ink">{busyMessage}</p>
          </div>
        </div>
      )}

      {addAfter !== null && (
        <AddSlideModal lessonId={lesson.id} afterSlideNumber={addAfter} onClose={() => setAddAfter(null)} onBusy={setBusyMessage} onAdded={selectSlide} onOptimisticAdd={optimisticAddSlide} />
      )}
      {duplicateSlide && <DuplicateSlideModal lessonId={lesson.id} sourceSlide={duplicateSlide} onClose={() => setDuplicateSlide(null)} onBusy={setBusyMessage} onDuplicated={selectSlide} onOptimisticDuplicate={optimisticDuplicateSlide} />}
      {isSlideTrashOpen && <SlideTrashModal lessonId={lesson.id} slides={trashedSlides} onClose={() => setIsSlideTrashOpen(false)} onBusy={setBusyMessage} onRestored={selectSlide} />}
      {isMetadataOpen && (
        <BuilderModalLayer label="Lesson settings">
          <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-auto rounded-xl bg-surface p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Lesson settings</h2>
                <p className="mt-1 text-sm text-[var(--br-text-muted)]">These details appear in admin lists and learner-facing lesson cards.</p>
              </div>
              <button type="button" onClick={() => setIsMetadataOpen(false)} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5"><X size={18} /></button>
            </div>
            <MetadataForm lesson={lesson} obe={obe} practiceModuleMode={practiceModuleMode} />
          </div>
        </BuilderModalLayer>
      )}
      {isLessonPreviewOpen ? <LessonPreviewModal lesson={lesson} slides={localSlides} phaseItems={phaseItems} practiceLinks={practiceLinks} template={template} blocks={blocks} activities={activities} courseFeatureImageUrl={courseFeatureImageUrl} initialSlideId={selectedSlide?.id ?? null} onClose={() => setIsLessonPreviewOpen(false)} /> : null}

      <header className="sticky top-0 z-30 mb-4 rounded-2xl border border-white/10 bg-[var(--br-dark-card)] px-3 py-3 text-on-dark shadow-xl sm:px-4">
        <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
          <nav className="flex min-w-0 items-center gap-1.5 overflow-hidden text-xs text-white/55">
            <Link href={practiceModuleMode ? "/admin/activities" : "/admin/courses"} className="hover:text-[var(--br-text-muted)]">{practiceModuleMode ? "Practice Modules" : "Courses"}</Link>
            {(() => {
              const placement = obe?.placements?.[0];
              if (!placement) return null;
              const courseTitle = placement.courses?.title || "Course";
              return (
                <>
                  <ChevronRight size={13} className="shrink-0 text-white/35" />
                  <Link href={`/admin/courses/${placement.course_id}/builder`} className="truncate hover:text-white">
                    {courseTitle}
                  </Link>
                </>
              );
            })()}
            <ChevronRight size={13} className="shrink-0 text-white/35" />
            <span className="truncate font-bold text-white/75">{lesson.title}</span>
          </nav>
          <div className="mt-1.5 flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-base font-black sm:text-lg">{lesson.title}</h1>
              <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-black">{lesson.level}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${lesson.status === "PUBLISHED" ? "bg-[var(--br-success)] text-on-dark" : "bg-white/10 text-white/65"}`}>{lesson.status}</span>
            </div>
            <button type="button" onClick={() => window.location.reload()} className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/15 text-white/80 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" aria-label="Reload page" title="Reload page">
              <RefreshCw size={16} />
            </button>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <BuilderHeaderUndoRedo {...textHistory} />
          <button type="button" onClick={() => setIsLessonPreviewOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 px-3 text-xs font-black text-white/85 hover:bg-white/10">
            <Eye size={15} /> <span className="hidden sm:inline">Preview lesson</span>
          </button>
          <a href={`/admin/lessons/${lesson.id}/print`} target="_blank" rel="noopener noreferrer" className="grid size-9 place-items-center rounded-lg border border-white/15 text-white/80 hover:bg-white/10" title="Print lesson" aria-label="Print lesson">
            <Printer size={16} />
          </a>
          {!practiceModuleMode ? <LessonPublishControl lesson={lesson} /> : null}
          <button type="button" onClick={() => setIsMetadataOpen(true)} className="grid size-9 place-items-center rounded-lg border border-white/15 text-white/80 hover:bg-white/10" title="Lesson settings">
            <Settings size={16} />
          </button>
          {isAdmin && lesson.title === "All Activities (Admin Only)" ? (
            <button type="button" onClick={seedReferenceLesson} disabled={isSeedingReference} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/15 px-3 text-xs font-black text-white/85 hover:bg-white/10 disabled:opacity-50" title="Add one sample slide for every activity type">
              <Sparkles size={15} /> <span className="hidden lg:inline">Seed activity reference</span>
            </button>
          ) : null}
          <Link href="/admin/content-library?type=LESSON_BLOCK" className="grid size-9 place-items-center rounded-lg border border-white/15 text-white/80 hover:bg-white/10" title="Content library"><Library size={16} /></Link>
        </div>
        </div>
      </header>

      <section className="grid min-w-0 gap-4 2xl:grid-cols-[230px_minmax(0,1fr)_390px]">
        <aside className="min-w-0 rounded-xl border border-[var(--br-border)] bg-surface shadow-sm 2xl:sticky 2xl:top-[92px] 2xl:flex 2xl:h-[calc(100vh-108px)] 2xl:flex-col 2xl:overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--br-border)] p-3">
            <div><p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--br-text-muted)]">Slides</p><p className="mt-0.5 text-xs font-bold text-ink">{localSlides.length} in lesson</p></div>
            <div className="flex items-center gap-1.5">
              {!practiceModuleMode ? <button type="button" onClick={() => setIsSlideTrashOpen(true)} className="relative grid size-8 place-items-center rounded-lg border border-[var(--br-border)] text-[var(--br-text-muted)] hover:bg-[var(--br-surface-muted)]" aria-label="Open slide trash" title="Slide trash">
                <Trash2 size={14} />
                {trashedSlides.length ? <span className="absolute -right-1.5 -top-1.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-[var(--br-danger)] px-1 text-[9px] font-black text-on-dark">{trashedSlides.length}</span> : null}
              </button> : null}
              {!practiceModuleMode ? <button type="button" onClick={() => setAddAfter(selectedSlide?.slide_number ?? localSlides.length)} className="grid size-8 place-items-center rounded-lg bg-[var(--br-brand)] text-on-dark" aria-label="Add slide"><Plus size={15} /></button> : null}
            </div>
          </div>
          <div ref={timelineRef} className="flex touch-pan-x gap-2 overflow-x-auto p-3 2xl:flex-1 2xl:flex-col 2xl:overflow-y-auto 2xl:overflow-x-hidden">
            {!practiceModuleMode ? <button type="button" onClick={() => setAddAfter(0)} className="hidden w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--br-border)] px-2 py-2 text-[10px] font-black text-[var(--br-text-muted)] hover:border-[var(--br-brand)] hover:text-[var(--br-brand)] 2xl:flex"><Plus size={12} /> Add at beginning</button> : null}
            {authoringSlides.map((slide, index) => { const blockCount = blocksBySlide.get(slide.id)?.length ?? 0; const activityCount = activities.filter((activity) => activity.slide_id === slide.id).length; return <div key={slide.id} ref={slide.id === selectedSlide?.id ? selectedTimelineItemRef : null} className="flex shrink-0 items-center gap-1 2xl:w-full 2xl:flex-col"><button type="button" draggable onDragStart={() => setDraggedSlideId(slide.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => reorderSlideCards(slide.id)} onDragEnd={() => setDraggedSlideId(null)} onClick={() => selectSlide(slide.id)} className={`group w-48 min-w-0 rounded-xl border p-2.5 text-left transition 2xl:w-full ${slide.id === selectedSlide?.id ? "border-[var(--br-brand)] bg-[var(--br-brand-soft)] shadow-sm" : "border-[var(--br-border)] hover:border-[var(--br-brand)]/30"}`}><div className="flex items-center gap-2"><GripVertical size={13} className="shrink-0 cursor-grab text-[var(--br-text-muted)]" /><span className={`grid size-6 shrink-0 place-items-center rounded-md text-[10px] font-black ${slide.id === selectedSlide?.id ? "bg-[var(--br-brand)] text-on-dark" : "bg-[var(--br-surface-muted)] text-[var(--br-text-muted)]"}`}>{index + 1}</span><span className="min-w-0 flex-1 truncate text-xs font-black text-ink">{slide.title}</span></div><div className="mt-2 flex items-center gap-2 pl-5 text-[9px] font-bold text-[var(--br-text-muted)]"><span className="inline-flex items-center gap-1"><span className={`size-1.5 rounded-full ${blockCount ? "bg-[var(--br-brand)]" : "bg-[var(--br-border)]"}`} />Learn {blockCount || ""}</span><span className="inline-flex items-center gap-1"><span className={`size-1.5 rounded-full ${activityCount ? "bg-[var(--br-success)]" : "bg-[var(--br-border)]"}`} />Practice {activityCount || ""}</span></div></button>{!practiceModuleMode ? <button type="button" onClick={() => setAddAfter(slide.slide_number)} className="grid size-6 shrink-0 place-items-center rounded-full border border-dashed border-[var(--br-border)] text-[var(--br-text-muted)] hover:border-[var(--br-brand)] hover:text-[var(--br-brand)] 2xl:-my-1" aria-label={`Add slide after ${index + 1}`}><Plus size={11} /></button> : null}</div>; })}
            {!practiceModuleMode && !authoringSlides.length ? <button type="button" onClick={() => setAddAfter(0)} className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[var(--br-border)] px-4 py-3 text-sm text-[var(--br-text-muted)]"><Plus size={15} /> Add first slide</button> : null}
          </div>
          {!practiceModuleMode ? <button type="button" onClick={() => setIsSlideTrashOpen(true)} className="hidden items-center justify-between border-t border-[var(--br-border)] p-3 text-xs font-bold text-[var(--br-text-muted)] hover:bg-[var(--br-surface-muted)] 2xl:flex"><span className="inline-flex items-center gap-2"><Trash2 size={14} /> Slide trash</span>{trashedSlides.length ? <span className="rounded-full bg-[var(--br-surface-muted)] px-2 py-0.5 text-[10px]">{trashedSlides.length}</span> : null}</button> : null}
        </aside>

        <section className="min-w-0 rounded-xl border border-[var(--br-border)] bg-surface p-2.5 shadow-sm sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--br-brand)]">Learner preview</p>
              <h2 className="mt-1 text-sm font-black text-ink">{selectedSlide ? practiceModuleMode ? "One-slide module" : `Slide ${selectedIndex + 1} of ${localSlides.length}` : "No slide selected"}</h2>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <PreviewDeviceControl value={previewDevice} onChange={setPreviewDevice} />
              {!practiceModuleMode ? <><button type="button" onClick={() => selectRelative(-1)} disabled={selectedIndex <= 0} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5 disabled:opacity-35"><ArrowLeft size={16} /></button>
              <span className="min-w-16 text-center text-sm text-[var(--br-text-muted)]">{selectedSlide ? `${selectedIndex + 1} / ${localSlides.length}` : "0 / 0"}</span>
              <button type="button" onClick={() => selectRelative(1)} disabled={selectedIndex < 0 || selectedIndex >= localSlides.length - 1} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5 disabled:opacity-35"><ArrowRight size={16} /></button></> : null}
            </div>
          </div>
          <BuilderDevicePreviewFrame device={previewDevice} title={`${previewDevice.toLowerCase()} preview of ${selectedSlide?.title ?? lesson.title}`}>
            <div className="rounded-[18px] bg-[var(--br-canvas-elevated)] p-1.5 sm:p-2">
              <div className="min-h-[480px] rounded-[15px] bg-surface p-2 shadow-inner sm:p-3">
              {selectedSlide ? (
                <>
                  <div className="mb-3 rounded-[14px] bg-[var(--br-dark-card)] px-4 py-3 text-on-dark">
                    <div className="flex items-center justify-between gap-2"><p className="text-[10px] font-black uppercase tracking-[0.12em] text-white/50">Slide {selectedSlide.slide_number}</p><button type="button" onClick={() => setBuilderMode("SLIDE")} className="grid size-7 place-items-center rounded-lg bg-white/10 text-white/75" aria-label="Edit slide settings"><Settings size={13} /></button></div>
                    <h3 className="mt-1 text-xl font-black sm:text-2xl">{selectedSlide.title}</h3>
                    {selectedSlide.section_label && <p className="mt-1 text-sm text-white/60">{selectedSlide.section_label}</p>}
                  </div>
                  <div className="mb-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Preview Learn or Practice"><button type="button" onClick={() => setBuilderMode("LEARN")} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-black ${previewMode === "LEARN" ? "bg-[var(--br-brand)] text-on-dark shadow-sm" : "bg-[var(--br-surface-muted)] text-[var(--br-brand)]"}`}><BookOpen size={15} /> Learn</button><button type="button" onClick={() => setBuilderMode("PRACTICE")} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-black ${previewMode === "PRACTICE" ? "bg-[var(--br-chart-secondary)] text-on-dark shadow-sm" : "bg-[var(--br-success-soft)] text-[var(--br-chart-secondary)]"}`}><PenLine size={15} /> Practice</button></div>
                  {previewMode === "PRACTICE" ? selectedActivities.length ? <PreviewActivitySequence key={selectedSlide.id} activities={selectedActivities} onNextSlide={() => selectRelative(1)} /> : <div className="grid min-h-56 w-full place-items-center rounded-xl border border-dashed border-[var(--br-border)] p-6 text-center text-sm text-[var(--br-text-muted)]">No Practice activity on this slide yet.</div> : selectedBlocks.length ? <div className="lesson-builder-content"><LessonBlockPreview blocks={selectedBlocks} emptyText="All blocks on this slide are hidden from learners." /></div> : <div className="grid min-h-56 w-full place-items-center rounded-xl border border-dashed border-[var(--br-border)] p-6 text-center text-sm text-[var(--br-text-muted)]">No Learn content on this slide yet.</div>}
                </>
              ) : (
                <div className="grid min-h-[360px] place-items-center text-center text-sm text-[var(--br-text-muted)]">Add your first slide below.</div>
              )}
              </div>
            </div>
          </BuilderDevicePreviewFrame>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--br-border)] pt-3"><button type="button" onClick={() => selectRelative(-1)} disabled={selectedIndex <= 0} className="inline-flex items-center gap-2 rounded-lg border border-[var(--br-border)] px-3 py-2 text-xs font-black disabled:opacity-35"><ArrowLeft size={14} /> Previous</button><span className="text-[10px] font-bold text-[var(--br-text-muted)]">Preview follows the selected editor tab</span><button type="button" onClick={() => selectRelative(1)} disabled={selectedIndex < 0 || selectedIndex >= localSlides.length - 1} className="inline-flex items-center gap-2 rounded-lg border border-[var(--br-border)] px-3 py-2 text-xs font-black disabled:opacity-35">Next <ArrowRight size={14} /></button></div>
        </section>
        <aside className="min-w-0 max-w-full overflow-x-hidden rounded-xl border border-[var(--br-border)] bg-surface p-3 shadow-sm sm:p-4 2xl:sticky 2xl:top-[92px] 2xl:max-h-[calc(100vh-108px)] 2xl:overflow-y-auto">
          {selectedSlide ? (
            <SelectedSlideEditor
              key={selectedSlide.id}
              lessonId={lesson.id}
              slide={selectedSlide}
              slideIndex={selectedIndex}
              slideCount={localSlides.length}
              slides={localSlides}
              blocks={selectedBlocks}
              activities={activities}
              slideActivities={selectedActivities}
              onDuplicateSlide={setDuplicateSlide}
              onMoveSlide={optimisticMoveSlide}
              onDeleteSlide={optimisticDeleteSlide}
              obe={obe}
              mode={builderMode}
              onModeChange={setBuilderMode}
              practiceModuleMode={practiceModuleMode}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-[var(--br-border)] p-8 text-center text-sm text-[var(--br-text-muted)]">Select or add a slide to edit.</div>
          )}
        </aside>
      </section>
    </main>
  );
}

function LessonPlayerSettings({ lesson }: { lesson: Lesson }) {
  const [separatePractice, setSeparatePractice] = useState(lesson.lesson_template === "LTP");
  const allowAutoplay = separatePractice || lesson.lesson_template === "LO";

  return <section className="rounded-xl border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-4">
    <div><h3 className="text-sm font-black text-ink">Learning sequence</h3><p className="mt-1 max-w-xl text-xs leading-5 text-[var(--br-text-muted)]">Choose whether learners practice after each slide or after completing all learning slides.</p></div>
    <form action={updateLessonPlayerSettings.bind(null, lesson.id)} className="mt-4 grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="lessonTemplate" value={separatePractice ? "LTP" : lesson.lesson_template === "LO" || lesson.lesson_template === "PO" ? lesson.lesson_template : "LAP"} />
      <div className="rounded-lg border border-[var(--br-border)] bg-surface p-3">
        <label className="flex items-center gap-2 text-sm font-black text-ink"><input name="separatePractice" type="checkbox" checked={separatePractice} onChange={(event) => setSeparatePractice(event.target.checked)} className="size-4 accent-[var(--br-brand)]" />Show all Practice after Learn</label>
        <p className="mt-1 text-[11px] text-[var(--br-text-muted)]">When enabled, learners complete all Learn slides first, then practice. The slide list and editor stay the same.</p>
      </div>
      {allowAutoplay ? <div className="rounded-lg border border-[var(--br-border)] bg-surface p-3">
        <label className="flex items-center gap-2 text-sm font-black text-ink"><input name="autoplayEnabled" type="checkbox" defaultChecked={lesson.autoplay_enabled ?? false} className="size-4 accent-[var(--br-brand)]" />Enable Learn autoplay</label>
        <p className="mt-1 text-[11px] text-[var(--br-text-muted)]">Learn slides advance automatically when enabled. Practice stays manual.</p>
        <label className="mt-3 block text-xs font-bold text-[var(--br-text-muted)]">Timing mode<select name="autoplayMode" defaultValue={lesson.autoplay_mode ?? "NARRATION_DURATION"} className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm"><option value="NARRATION_DURATION">Match narration · 30 second fallback</option><option value="FIXED_DURATION">Fixed duration</option></select></label>
        <label className="mt-3 block text-xs font-bold text-[var(--br-text-muted)]">Fixed duration (seconds)<input name="autoplayDurationSeconds" type="number" min="5" max="600" defaultValue={lesson.autoplay_duration_seconds ?? 30} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /></label>
      </div> : null}
      <div className="flex items-center justify-between gap-3 sm:col-span-2">
        <p className="text-[11px] text-[var(--br-text-muted)]">Slide authoring stays unchanged. Practice always remains manual.</p>
        <button type="submit" className="rounded-lg bg-[var(--br-brand)] px-4 py-2.5 text-xs font-black text-on-dark">Save player settings</button>
      </div>
    </form>
    {separatePractice && lesson.lesson_template !== "LTP" ? <p className="mt-3 rounded-lg border border-sky-300/50 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">Save settings to apply this learning sequence.</p> : null}
  </section>;
}

function MetadataForm({ lesson, obe, practiceModuleMode = false }: { lesson: Lesson; obe?: ObeData; practiceModuleMode?: boolean }) {
  return (
    <>
      {!practiceModuleMode ? <LessonPlayerSettings lesson={lesson} /> : null}
      {!practiceModuleMode ? <form action={updateLessonBuilderDetails.bind(null, lesson.id)} data-busy-message="Saving lesson settings..." className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Title<input name="title" defaultValue={lesson.title} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Subtitle<input name="subtitle" defaultValue={lesson.subtitle ?? ""} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Topic<input name="topic" defaultValue={lesson.topic} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Category<input name="category" defaultValue={lesson.category ?? ""} placeholder="Grammar, Speaking, Exam prep" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">CEFR level<select name="level" defaultValue={lesson.level} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">{levelOptions.map((l) => <option key={l}>{l}</option>)}</select></label>
          <label className="text-sm">Status<input type="hidden" name="status" value={lesson.status} /><span className="mt-1 block rounded-md border border-[var(--br-border)] px-3 py-2">{lesson.status === "PUBLISHED" ? "Published" : "Draft"}</span><span className="mt-1 block text-[11px] text-[var(--br-text-muted)]">Use the Publish button after reviewing the lesson.</span></label>
          <label className="text-sm">Class duration (minutes)<input name="durationMinutes" type="number" min="1" defaultValue={lesson.duration_minutes ?? ""} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Estimated completion (minutes)<input name="estimatedCompletionMinutes" type="number" min="1" defaultValue={lesson.estimated_completion_minutes ?? ""} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Attempt timer (minutes)<input name="timerMinutes" type="number" min="1" defaultValue={lesson.timer_minutes ?? ""} placeholder="Untimed" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        </div>
        <SubmitButton label="Save settings" />
      </form> : <p className="mt-4 text-sm text-[var(--br-text-muted)]">Set module details above. Use this panel to define learner outcomes for the module.</p>}
      {obe ? (
        <LessonOutcomeManager
          lessonId={lesson.id}
          outcomes={obe.lessonOutcomes}
          courses={obe.courses}
          sections={obe.courseSections}
          placements={obe.placements}
          courseOutcomes={obe.courseOutcomes}
          mappings={obe.outcomeMappings}
          hideCoursePlacements={practiceModuleMode}
        />
      ) : null}
    </>
  );
}

function LessonPreviewModal({ lesson, slides: sourceSlides, phaseItems, practiceLinks, template, blocks, activities, courseFeatureImageUrl, initialSlideId, onClose }: {
  lesson: Lesson;
  slides: Slide[];
  phaseItems: PhaseItem[];
  practiceLinks: PracticeLink[];
  template: LessonTemplate;
  blocks: LessonBlock[];
  activities: Activity[];
  courseFeatureImageUrl: string | null;
  initialSlideId: string | null;
  onClose: () => void;
}) {
  const slides = useMemo<Array<Slide & { preview_phase?: "LEARN" | "PRACTICE" }>>(() => {
    if (template === "LAP") {
      return sourceSlides;
    }
    const visiblePhaseItems = phaseItems.filter((item) => item.phase === "LEARN"
      ? blocks.some((block) => block.slide_id === item.slide_id)
      : activities.some((activity) => activity.slide_id === item.slide_id));
    const steps = resolveLessonPlayerSteps({ template, phaseItems: visiblePhaseItems, links: practiceLinks });
    return steps.flatMap((step) => {
      if (step.type !== "LEARN" && step.type !== "PRACTICE") return [];
      const source = sourceSlides.find((slide) => slide.id === step.item.slide_id);
      return source ? [{ ...source, preview_phase: step.type }] : [];
    });
  }, [activities, blocks, phaseItems, practiceLinks, sourceSlides, template]);
  const initialIndex = Math.max(0, slides.findIndex((slide) => slide.id === initialSlideId));
  const [index, setIndex] = useState(initialIndex);
  const [tab, setTab] = useState<"LEARN" | "PRACTICE">(slides[initialIndex]?.preview_phase === "PRACTICE" || template === "PO" ? "PRACTICE" : "LEARN");
  const [showStart, setShowStart] = useState(true);
  const [showPracticeStart, setShowPracticeStart] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<BuilderPreviewDevice>("DESKTOP");
  const slide = slides[index] ?? null;
  const slideBlocks = slide ? blocks.filter((block) => block.slide_id === slide.id) : [];
  const slideActivities = slide ? (() => {
    return activities.filter((activity) => activity.slide_id === slide.id);
  })() : [];

  function go(nextIndex: number, showPhaseGate = false) {
    if (nextIndex < 0 || nextIndex >= slides.length) return;
    if (showPhaseGate && template === "LTP" && nextIndex > index && slides[index]?.preview_phase === "LEARN" && slides[nextIndex]?.preview_phase === "PRACTICE") {
      setShowPracticeStart(true);
      return;
    }
    setIndex(nextIndex);
    const nextSlide = slides[nextIndex];
    setTab(nextSlide?.content_order === "PRACTICE_FIRST" ? "PRACTICE" : "LEARN");
  }

  if (showStart) return <BuilderModalLayer label={`Preview ${lesson.title}`} className="bg-[var(--br-canvas)]" fullBleed><SystemLessonGate title={lesson.title} phase="START" buttonLabel={template === "PO" ? "Start Practicing" : "Start Learning"} imageUrl={courseFeatureImageUrl} slides={slides.map((item) => ({ title: item.title, player_phase: item.preview_phase }))} onStart={() => setShowStart(false)} /></BuilderModalLayer>;
  if (showPracticeStart) return <BuilderModalLayer label={`Preview ${lesson.title}`} className="bg-[var(--br-canvas)]" fullBleed><SystemLessonGate title={lesson.title} phase="PRACTICE" buttonLabel="Start Practicing" imageUrl={courseFeatureImageUrl} slides={slides.map((item) => ({ title: item.title, player_phase: item.preview_phase }))} onStart={() => { const next = slides.findIndex((item, itemIndex) => itemIndex > index && item.preview_phase === "PRACTICE"); if (next >= 0) { setIndex(next); setTab("PRACTICE"); } setShowPracticeStart(false); }} /></BuilderModalLayer>;

  return (
    <BuilderModalLayer label={`Preview ${lesson.title}`} className="bg-[var(--br-canvas)] backdrop-blur-none" fullBleed>
    <div className="flex min-h-dvh w-full flex-col bg-[var(--br-canvas)]">
      <header className="flex min-w-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--br-dark-card)] px-3 py-3 text-on-dark sm:px-5">
        <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-[0.14em] text-white/50">Creator preview</p><h2 className="truncate text-base font-black sm:text-lg">{lesson.title}</h2></div>
        <div className="flex shrink-0 items-center gap-2"><PreviewDeviceControl value={previewDevice} onChange={setPreviewDevice} dark /><span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/70 lg:inline">Slide {index + 1} of {slides.length}</span><button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg border border-white/15 hover:bg-white/10" aria-label="Close lesson preview"><X size={17} /></button></div>
      </header>
      <div className="flex gap-1 px-3 pt-3 sm:px-5" aria-label="Lesson progress">{slides.map((item, itemIndex) => <button key={item.id} type="button" onClick={() => go(itemIndex)} className={`h-1.5 min-w-1 flex-1 rounded-full transition ${itemIndex <= index ? "bg-[var(--br-brand)]" : "bg-[var(--br-border)]"}`} aria-label={`Preview slide ${itemIndex + 1}: ${item.title}`} />)}</div>
      <main className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-2 py-3 sm:px-5 sm:py-5">
        <BuilderDevicePreviewFrame device={previewDevice} title={`${previewDevice.toLowerCase()} full preview of ${lesson.title}`} minHeight={560}>
        {slide ? <section className="mx-auto max-w-5xl rounded-[18px] border border-[var(--br-border)] bg-surface p-2 shadow-sm sm:p-4">
          <div className="rounded-[14px] bg-[var(--br-dark-card)] px-4 py-3 text-on-dark"><p className="text-[10px] font-black uppercase tracking-[0.12em] text-white/50">Slide {index + 1}{slide.section_label ? ` · ${slide.section_label}` : ""}</p><h3 className="mt-1 text-xl font-black sm:text-2xl">{slide.title}</h3></div>
          {template === "LAP" ? <div className="my-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => setTab("LEARN")} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-black ${tab === "LEARN" ? "bg-[var(--br-brand)] text-on-dark" : "bg-[var(--br-surface-muted)] text-[var(--br-brand)]"}`}><BookOpen size={15} /> Learn</button><button type="button" onClick={() => setTab("PRACTICE")} className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-black ${tab === "PRACTICE" ? "bg-[var(--br-chart-secondary)] text-on-dark" : "bg-[var(--br-success-soft)] text-[var(--br-chart-secondary)]"}`}><PenLine size={15} /> Practice</button></div> : <p className={`my-3 inline-flex rounded-full px-3 py-1.5 text-xs font-black ${tab === "PRACTICE" ? "bg-[var(--br-success-soft)] text-[var(--br-chart-secondary)]" : "bg-[var(--br-brand-soft)] text-[var(--br-brand)]"}`}>{template === "PO" || slides[index].preview_phase === "PRACTICE" ? "Practice phase" : "Learn phase"}</p>}
          {tab === "LEARN" ? slideBlocks.length ? <div className="lesson-builder-content"><LessonBlockPreview blocks={slideBlocks} emptyText="All blocks on this slide are hidden from learners." /></div> : <div className="grid min-h-56 place-items-center rounded-xl border border-dashed border-[var(--br-border)] text-sm text-[var(--br-text-muted)]">No Learn content on this slide.</div> : slideActivities.length ? <PreviewActivitySequence key={slide.id} activities={slideActivities} onNextSlide={() => go(index + 1)} /> : <div className="grid min-h-56 place-items-center rounded-xl border border-dashed border-[var(--br-border)] text-sm text-[var(--br-text-muted)]">No Practice activity on this slide.</div>}
        </section> : <div className="grid flex-1 place-items-center text-sm text-[var(--br-text-muted)]">This lesson has no slides yet.</div>}
        </BuilderDevicePreviewFrame>
      </main>
      <footer className="flex items-center justify-between gap-3 border-t border-[var(--br-border)] bg-surface px-3 py-3 sm:px-5"><button type="button" onClick={() => go(index - 1)} disabled={index <= 0} className="inline-flex items-center gap-2 rounded-lg border border-[var(--br-border)] px-3 py-2 text-xs font-black disabled:opacity-35"><ArrowLeft size={14} /> Previous</button><label className="text-xs font-bold text-[var(--br-text-muted)]"><span className="sr-only">Jump to slide</span><select value={index} onChange={(event) => go(Number(event.target.value))} className="rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-xs font-black text-ink">{slides.map((item, itemIndex) => <option key={item.id} value={itemIndex}>{itemIndex + 1}. {item.title}</option>)}</select></label><button type="button" onClick={() => go(index + 1, true)} disabled={index >= slides.length - 1} className="inline-flex items-center gap-2 rounded-lg bg-[var(--br-brand)] px-3 py-2 text-xs font-black text-on-dark disabled:opacity-35">Next <ArrowRight size={14} /></button></footer>
    </div>
    </BuilderModalLayer>
  );
}

function PreviewActivitySequence({ activities, onNextSlide }: { activities: Activity[]; onNextSlide: () => void }) {
  const [activityIndex, setActivityIndex] = useState(0);
  const activity = activities[activityIndex] ?? activities[0];
  if (!activity) return null;
  function handleNext() {
    if (activityIndex < activities.length - 1) {
      setActivityIndex((current) => current + 1);
      return;
    }
    onNextSlide();
  }
  return <div className="space-y-3">{activities.length > 1 ? <div className="flex items-center gap-2" role="tablist" aria-label="Activities on this slide">{activities.map((item, index) => <button key={item.id} type="button" role="tab" aria-selected={index === activityIndex} onClick={() => setActivityIndex(index)} className={`min-w-0 flex-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition sm:px-3 ${index === activityIndex ? "border-[var(--br-chart-secondary)] bg-[var(--br-chart-secondary)] text-on-dark shadow-sm" : "border-[var(--br-surface-strong)] bg-surface text-[var(--br-text-muted)] hover:border-[var(--br-chart-secondary)]/40 hover:bg-[var(--br-success-soft)] hover:text-[var(--br-chart-secondary)]"}`}>Activity {index + 1}</button>)}</div> : null}<LessonActivityPanel key={activity.id} activity={{ id: activity.id, activity_type: activity.activity_type, activity_data: activity.activity_data }} onNext={handleNext} nextLabel={activityIndex < activities.length - 1 ? "Next activity" : "Next slide"} previewOnly /></div>;
}

function ActivityPickerModal({ lessonId, slide, blocks, onClose, onOpenBank, onOpenAi }: {
  lessonId: string;
  slide: Slide;
  blocks: LessonBlock[];
  onClose: () => void;
  onOpenBank: () => void;
  onOpenAi: () => void;
}) {
  const [skill, setSkill] = useState<"ALL" | LessonActivitySkill>("ALL");
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("MCQ");
  const filtered = LESSON_ACTIVITY_CATALOG.filter((activity) => {
    if (activity.type === "DRAG_DROP") return false;
    if (skill !== "ALL" && !activity.skills.includes(skill)) return false;
    const query = search.trim().toLowerCase();
    return !query || `${activity.label} ${activity.description} ${activity.skills.join(" ")}`.toLowerCase().includes(query);
  });
  const selected = lessonActivityDefinition(selectedType);
  const tongueTwisterBlock = blocks.find((block) => block.block_type === "TONGUE_TWISTER");
  const tongueTwisterContent = asRecord(tongueTwisterBlock?.content);
  const tongueTwisterItem = Array.isArray(tongueTwisterContent.items) ? asRecord(tongueTwisterContent.items[0]) : {};
  const tongueTwisterText = asString(tongueTwisterItem.text ?? tongueTwisterContent.text);
  const tongueTwisterAudio = asString(tongueTwisterItem.audio_path ?? tongueTwisterContent.audio_path);
  const tongueTwisterActivityData = selectedType === "TONGUE_TWISTER" ? JSON.stringify({
    title: asString(tongueTwisterContent.title) || "Tongue Twister Challenge",
    prompt: "Listen to the model, then try saying it aloud.",
    passage: tongueTwisterText,
    audio_url: tongueTwisterAudio,
  }) : null;

  function skillIcon(activitySkills: LessonActivitySkill[]) {
    if (activitySkills.includes("LISTENING")) return Headphones;
    if (activitySkills.includes("SPEAKING")) return Mic2;
    if (activitySkills.includes("WRITING")) return PenLine;
    if (activitySkills.includes("READING")) return BookOpen;
    return Activity;
  }

  return (
    <BuilderModalLayer labelledBy="activity-picker-title">
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[18px] border border-[var(--br-border)] bg-surface shadow-2xl sm:max-h-[calc(100dvh-3rem)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--br-border)] px-4 py-4 sm:px-5">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--br-chart-secondary)]">Practice</p>
            <h2 id="activity-picker-title" className="mt-1 text-xl font-black text-ink">Add practice activity</h2>
            <p className="mt-1 text-sm text-[var(--br-text-muted)]">Choose by skill, or search every activity available in BrenUp.</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--br-border)] hover:bg-[var(--br-surface-muted)]" aria-label="Close activity picker"><X size={17} /></button>
        </div>
        <div className="border-b border-[var(--br-border)] px-4 py-3 sm:px-5">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--br-text-muted)]" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search activities" className="h-10 w-full rounded-xl border border-[var(--br-border)] bg-surface pl-9 pr-3 text-sm outline-none focus:border-[var(--br-brand)]" />
          </label>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {LESSON_ACTIVITY_SKILLS.map((item) => <button key={item.id} type="button" onClick={() => setSkill(item.id)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-black transition ${skill === item.id ? "bg-[var(--br-brand)] text-on-dark" : "bg-[var(--br-surface-muted)] text-[var(--br-text-muted)] hover:text-ink"}`}>{item.label}</button>)}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((activity) => {
              const Icon = skillIcon(activity.skills);
              const active = selectedType === activity.type;
              return <button key={activity.type} type="button" onClick={() => setSelectedType(activity.type)} className={`min-w-0 rounded-xl border p-3 text-left transition ${active ? "border-[var(--br-brand)] bg-[var(--br-brand-soft)] shadow-sm" : "border-[var(--br-border)] bg-surface hover:border-[var(--br-brand)]/35 hover:bg-[var(--br-surface-muted)]/60"}`}>
                <span className="flex items-start gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${active ? "bg-[var(--br-brand)] text-on-dark" : "bg-[var(--br-surface-muted)] text-[var(--br-brand)]"}`}><Icon size={17} /></span><span className="min-w-0"><span className="flex items-center gap-1.5"><strong className="truncate text-sm text-ink">{activity.label}</strong>{activity.aiEnhanced ? <Sparkles size={12} className="shrink-0 text-emerald-600" /> : null}</span><span className="mt-1 block text-xs leading-4 text-[var(--br-text-muted)]">{activity.description}</span><span className="mt-2 flex flex-wrap gap-1">{activity.skills.slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-[var(--br-surface-muted)] px-1.5 py-0.5 text-[9px] font-black text-[var(--br-text-muted)]">{tag}</span>)}</span></span></span>
              </button>;
            })}
          </div>
          {!filtered.length ? <div className="rounded-xl border border-dashed border-[var(--br-border)] p-10 text-center text-sm text-[var(--br-text-muted)]">No activities match this search.</div> : null}
        </div>
        <div className="flex flex-col gap-3 border-t border-[var(--br-border)] bg-[var(--br-surface-muted)]/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex gap-2">
            <button type="button" onClick={() => { onClose(); onOpenBank(); }} className="inline-flex items-center gap-2 rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-xs font-black"><Library size={14} /> Activity bank</button>
            <button type="button" onClick={() => { onClose(); onOpenAi(); }} className="inline-flex items-center gap-2 rounded-lg border border-emerald-600/20 bg-emerald-600/5 px-3 py-2 text-xs font-black text-emerald-700"><Sparkles size={14} /> Generate with AI</button>
          </div>
          <form action={addLessonSlideActivity.bind(null, lessonId, slide.id, slide.slide_number)} data-busy-message={`Adding ${selected?.label ?? "activity"}...`} onSubmit={onClose}>
            <input type="hidden" name="activityType" value={selectedType} />
            {tongueTwisterActivityData ? <input type="hidden" name="activityData" value={tongueTwisterActivityData} /> : null}
            <button className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--br-brand)] px-4 py-2.5 text-sm font-black text-on-dark sm:w-auto"><Plus size={15} /> Add {selected?.label ?? "activity"}</button>
          </form>
        </div>
      </div>
    </BuilderModalLayer>
  );
}

function SelectedSlideEditor({
  lessonId, slide, slideIndex, slideCount, slides, blocks, activities, slideActivities, onDuplicateSlide, onMoveSlide, onDeleteSlide, obe, mode, onModeChange, practiceModuleMode = false
}: {
  lessonId: string; slide: Slide; slideIndex: number; slideCount: number; slides: Slide[];
  blocks: LessonBlock[]; activities: Activity[]; slideActivities: Activity[];
  onDuplicateSlide: (slide: Slide) => void;
  onMoveSlide: (slideId: string, direction: -1 | 1) => void;
  onDeleteSlide: (slideId: string) => void;
  obe?: ObeData;
  mode: BuilderMode;
  onModeChange: (mode: BuilderMode) => void;
  practiceModuleMode?: boolean;
}) {
  const [openBlockId, setOpenBlockId] = useState<string | null>(null);
  const [isActivityBankOpen, setIsActivityBankOpen] = useState(false);
  const [isMappingOpen, setIsMappingOpen] = useState(false);
  const [isAiGenOpen, setIsAiGenOpen] = useState(false);
  const [isActivityPickerOpen, setIsActivityPickerOpen] = useState(false);
  const [localBlocks, setLocalBlocks] = useState(blocks);
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [isBlockReordering, startBlockReorder] = useTransition();
  useEffect(() => setLocalBlocks(blocks), [blocks]);
  const openBlock = localBlocks.find((block) => block.id === openBlockId) ?? null;
  const openBlockIndex = openBlock ? localBlocks.findIndex((block) => block.id === openBlock.id) : -1;
  const editorModes: BuilderMode[] = ["SLIDE", "LEARN", "PRACTICE"];

  function reorderBlockCards(targetId: string) {
    if (!draggedBlockId || draggedBlockId === targetId || isBlockReordering) return;
    const from = localBlocks.findIndex((block) => block.id === draggedBlockId);
    const to = localBlocks.findIndex((block) => block.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...localBlocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const ordered = next.map((block, index) => ({ ...block, position: index + 1 }));
    setLocalBlocks(ordered);
    startBlockReorder(async () => {
      try {
        await reorderLessonBlocks(lessonId, slide.id, ordered.map((block) => block.id));
      } catch {
        setLocalBlocks(blocks);
      }
    });
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden">
      <div className={`grid ${editorModes.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl bg-[var(--br-surface-muted)] p-1`} role="tablist" aria-label="Selected slide editor">
        {([
          { id: "SLIDE" as const, label: "Slide", icon: SlidersHorizontal },
          { id: "LEARN" as const, label: "Learn", icon: BookOpen },
          { id: "PRACTICE" as const, label: "Practice", icon: PenLine },
        ]).filter(({ id }) => editorModes.includes(id)).map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => onModeChange(id)} className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-black transition ${mode === id ? "bg-surface text-[var(--br-brand)] shadow-sm" : "text-[var(--br-text-muted)] hover:text-ink"}`}><Icon size={14} /><span className="truncate">{label}</span>{id === "LEARN" && localBlocks.length ? <span className="rounded-full bg-[var(--br-brand-soft)] px-1.5 text-[9px]">{localBlocks.length}</span> : null}{id === "PRACTICE" && slideActivities.length ? <span className="rounded-full bg-[var(--br-success-soft)] px-1.5 text-[9px] text-[var(--br-success)]">{slideActivities.length}</span> : null}</button>)}
      </div>

      {mode === "SLIDE" ? <section className="mt-4 min-w-0">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--br-brand)]">Slide {slideIndex + 1}</p><h2 className="mt-1 text-lg font-black text-ink">Slide setup</h2></div><SlideNarrationRecorder key={slide.id} lessonId={lessonId} slideId={slide.id} /></div>
        <form action={updateBuilderSlide.bind(null, lessonId, slide.id)} data-busy-message="Saving slide..." className="mt-4 grid gap-3">
          <input type="hidden" name="type" value="INFO" /><input type="hidden" name="rawText" value={slide.title} />
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Slide title<input name="title" defaultValue={slide.title} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-[var(--br-brand)]" /></label>
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Section label<input name="sectionLabel" defaultValue={slide.section_label ?? ""} className="mt-1.5 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-[var(--br-brand)]" /></label>
          <div className="rounded-xl border border-[var(--br-border)] p-3"><p className="text-xs font-black text-ink">Learner opens</p><div className="mt-2 grid grid-cols-2 gap-2"><label className="cursor-pointer rounded-lg border border-[var(--br-border)] px-3 py-2 text-center text-xs font-black has-[:checked]:border-[var(--br-brand)] has-[:checked]:bg-[var(--br-brand-soft)] has-[:checked]:text-[var(--br-brand)]"><input type="radio" name="contentOrder" value="LEARN_FIRST" defaultChecked={(slide.content_order ?? "LEARN_FIRST") === "LEARN_FIRST"} className="sr-only" />Learn first</label><label className="cursor-pointer rounded-lg border border-[var(--br-border)] px-3 py-2 text-center text-xs font-black has-[:checked]:border-[var(--br-chart-secondary)] has-[:checked]:bg-[var(--br-success-soft)] has-[:checked]:text-[var(--br-chart-secondary)]"><input type="radio" name="contentOrder" value="PRACTICE_FIRST" defaultChecked={slide.content_order === "PRACTICE_FIRST"} className="sr-only" />Practice first</label></div><label className="mt-3 flex cursor-pointer items-center justify-between gap-3 text-xs font-bold text-[var(--br-text-muted)]"><span>Require Practice before Learn</span><input type="checkbox" name="requirePracticeBeforeLearn" defaultChecked={Boolean(slide.require_practice_before_learn)} className="peer sr-only" /><span className="relative h-5 w-9 shrink-0 rounded-full bg-black/15 transition peer-checked:bg-[var(--br-brand)] after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-surface after:transition peer-checked:after:translate-x-4" /></label></div>
          <SubmitButton label="Save slide" />
        </form>
        {!practiceModuleMode ? <div className="mt-4 border-t border-[var(--br-border)] pt-4"><p className="text-xs font-black text-ink">Position and actions</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => onMoveSlide(slide.id, -1)} disabled={slideIndex === 0} className="grid size-9 place-items-center rounded-lg border border-[var(--br-border)] disabled:opacity-35" aria-label="Move slide up"><ArrowUp size={15} /></button><button type="button" onClick={() => onMoveSlide(slide.id, 1)} disabled={slideIndex === slideCount - 1} className="grid size-9 place-items-center rounded-lg border border-[var(--br-border)] disabled:opacity-35" aria-label="Move slide down"><ArrowDown size={15} /></button><form action={moveBuilderSlideToPosition.bind(null, lessonId, slide.id)} data-busy-message="Moving slide..." className="flex min-w-0 flex-1 gap-2"><select name="position" defaultValue={slideIndex + 1} className="min-w-0 flex-1 rounded-lg border border-[var(--br-border)] bg-surface px-2 text-xs">{Array.from({ length: slideCount }, (_, index) => <option key={index + 1} value={index + 1}>Move to slide {index + 1}</option>)}</select><button className="rounded-lg border border-[var(--br-border)] px-3 text-xs font-black">Go</button></form><button type="button" onClick={() => onDuplicateSlide(slide)} className="grid size-9 place-items-center rounded-lg border border-[var(--br-border)]" aria-label="Duplicate slide"><Copy size={15} /></button><button type="button" onClick={() => onDeleteSlide(slide.id)} className="grid size-9 place-items-center rounded-lg border border-[var(--br-danger)]/25 text-[var(--br-danger)]" aria-label="Delete slide"><Trash2 size={15} /></button></div></div> : null}
      </section> : null}

      {mode === "LEARN" ? <section className="mt-4 min-w-0">
        <div><p className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--br-brand)]">Learn content</p><h2 className="mt-1 text-lg font-black text-ink">What learners study</h2><p className="mt-1 text-xs text-[var(--br-text-muted)]">Drag blocks to reorder. Open a block to edit it in focus.</p></div>
        <div className="mt-4 space-y-2.5">{localBlocks.map((block, blockIndex) => <div key={block.id} draggable onDragStart={() => setDraggedBlockId(block.id)} onDragEnd={() => setDraggedBlockId(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => reorderBlockCards(block.id)} className={`group flex min-w-0 items-center gap-2 rounded-xl border bg-surface p-2.5 transition ${draggedBlockId === block.id ? "border-[var(--br-brand)] opacity-50" : "border-[var(--br-border)] hover:border-[var(--br-brand)]/30"}`}><GripVertical size={15} className="shrink-0 cursor-grab text-[var(--br-text-muted)]" /><button type="button" onClick={() => setOpenBlockId(block.id)} className="min-w-0 flex-1 text-left"><span className="flex items-center gap-2"><span className="truncate text-sm font-black text-ink">{labelForBlockType(block.block_type)}</span>{asRecord(block.content).hidden_from_learners === true ? <span className="shrink-0 rounded-full bg-[var(--br-danger)]/10 px-2 py-0.5 text-[9px] font-black text-[var(--br-danger)]">Hidden</span> : null}</span><span className="mt-0.5 block truncate text-[10px] text-[var(--br-text-muted)]">{blockSummary(block) || `Block ${block.position}`}</span></button><div className="flex shrink-0 gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"><form action={moveLessonBlock.bind(null, lessonId, slide.id, block.id, "up")} data-busy-message="Moving block..."><button disabled={blockIndex === 0} className="grid size-7 place-items-center rounded-md hover:bg-[var(--br-surface-muted)] disabled:opacity-25" aria-label="Move block up"><ArrowUp size={12} /></button></form><form action={moveLessonBlock.bind(null, lessonId, slide.id, block.id, "down")} data-busy-message="Moving block..."><button disabled={blockIndex === localBlocks.length - 1} className="grid size-7 place-items-center rounded-md hover:bg-[var(--br-surface-muted)] disabled:opacity-25" aria-label="Move block down"><ArrowDown size={12} /></button></form><button type="button" onClick={() => setOpenBlockId(block.id)} className="grid size-7 place-items-center rounded-md hover:bg-[var(--br-surface-muted)]" aria-label="Edit block"><Settings size={12} /></button></div></div>)}{!localBlocks.length ? <div className="rounded-xl border border-dashed border-[var(--br-border)] p-8 text-center"><BookOpen className="mx-auto size-6 text-[var(--br-text-muted)]" /><p className="mt-2 text-sm font-bold text-ink">No Learn content yet</p><p className="mt-1 text-xs text-[var(--br-text-muted)]">Add the first content block for this slide.</p></div> : null}</div>
        <details className="mt-3 rounded-xl border border-dashed border-[var(--br-brand)]/35 bg-[var(--br-brand-soft)]/35"><summary className="cursor-pointer list-none px-3 py-3 text-sm font-black text-[var(--br-brand)]"><span className="inline-flex items-center gap-2"><Plus size={15} /> Add content block</span></summary><form action={addLessonBlock.bind(null, lessonId, slide.id)} data-busy-message="Adding content block..." className="grid gap-3 border-t border-[var(--br-brand)]/15 p-3"><select name="blockType" defaultValue="TEXT" aria-label="Content block type" className="w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm">{sortedBlockTypes.map((type) => <option key={type} value={type}>{labelForBlockType(type)}</option>)}</select><button className="rounded-lg bg-[var(--br-dark-card)] px-4 py-2.5 text-sm font-black text-on-dark">Add block</button></form></details>
      </section> : null}

      {mode === "PRACTICE" ? <section className="mt-4 min-w-0">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.14em] text-[var(--br-chart-secondary)]">Practice</p><h2 className="mt-1 text-lg font-black text-ink">Interactive activities</h2><p className="mt-1 text-xs text-[var(--br-text-muted)]">Create, reuse, map, and score practice on this slide.</p></div><button type="button" onClick={() => setIsActivityPickerOpen(true)} className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--br-brand)] text-on-dark" aria-label="Add activity"><Plus size={17} /></button></div>
        <div className="mt-4 grid gap-3">{slideActivities.length ? <div className="rounded-xl border border-[var(--br-border)] bg-[var(--br-surface-muted)] p-2.5"><InLessonActivitiesEditor key={slide.id} lessonId={lessonId} initialActivities={slideActivities} embedded /></div> : <div className="rounded-xl border border-dashed border-[var(--br-border)] p-8 text-center"><PenLine className="mx-auto size-6 text-[var(--br-text-muted)]" /><p className="mt-2 text-sm font-bold text-ink">No Practice activity yet</p><p className="mt-1 text-xs text-[var(--br-text-muted)]">Choose by skill or reuse one from the activity bank.</p></div>}{slideActivities.map((activity) => <ActivityMoveCopyControls key={activity.id} lessonId={lessonId} activity={activity} currentSlide={slide} slides={slides} activities={activities} />)}</div>
        <div className="mt-3 grid grid-cols-2 gap-2"><button type="button" onClick={() => setIsActivityPickerOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--br-brand)] px-3 py-2.5 text-xs font-black text-on-dark"><Plus size={14} /> Add activity</button><button type="button" onClick={() => setIsActivityBankOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--br-border)] px-3 py-2.5 text-xs font-black"><Library size={14} /> Activity bank</button>{slideActivities.length > 0 && obe ? <button type="button" onClick={() => setIsMappingOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--br-border)] px-3 py-2.5 text-xs font-black"><Target size={14} /> Outcomes</button> : null}<button type="button" onClick={() => setIsAiGenOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-600/20 bg-emerald-600/5 px-3 py-2.5 text-xs font-black text-emerald-700"><Sparkles size={14} /> Generate</button></div>
      </section> : null}

        {openBlock ? <BlockEditModal key={openBlock.id} lessonId={lessonId} slideId={slide.id} block={openBlock} blockIndex={openBlockIndex} blockCount={localBlocks.length} onClose={() => setOpenBlockId(null)} /> : null}
        {isActivityPickerOpen ? <ActivityPickerModal lessonId={lessonId} slide={slide} blocks={localBlocks} onClose={() => setIsActivityPickerOpen(false)} onOpenBank={() => setIsActivityBankOpen(true)} onOpenAi={() => setIsAiGenOpen(true)} /> : null}
        {isActivityBankOpen ? (
          <ActivityBankModal lessonId={lessonId} slide={slide} slides={slides} activities={activities} onClose={() => setIsActivityBankOpen(false)} />
        ) : null}
        {isMappingOpen && obe && (
          <BuilderModalLayer label="Outcome and scoring mapping">
            <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col rounded-xl bg-surface p-4 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-5">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--br-border)] pb-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-chart-primary)] font-bold">Outcome &amp; Scoring Mapping</p>
                  <h3 className="mt-1 text-lg font-semibold text-ink">Connect questions to measurable learning evidence</h3>
                </div>
                <button type="button" onClick={() => setIsMappingOpen(false)} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5" aria-label="Close mapping"><X size={16} /></button>
              </div>
              <div className="mt-4 flex-1 overflow-y-auto pr-1 grid gap-4">
                {slideActivities.map((activity, idx) => (
                  <div key={activity.id} className="rounded-lg border border-[var(--br-border)] bg-surface-muted p-3">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-moss">Activity {idx + 1}: {lessonActivityDefinition(activity.activity_type)?.label ?? activity.activity_type.replaceAll("_", " ")}</p>
                    <LessonAssessmentMetadataEditor
                      activity={{ id: activity.id, activity_type: activity.activity_type, activity_data: activity.activity_data }}
                      lessonOutcomes={obe.lessonOutcomes}
                      skills={obe.skills}
                      targets={obe.learningTargets}
                      targetSkillMappings={obe.targetSkillMappings}
                      targetCategoryMappings={obe.targetCategoryMappings}
                      categories={obe.categories}
                      actions={obe.actionComponents}
                      actionSkillMappings={obe.actionSkillMappings}
                      metadata={obe.assessmentItems}
                      metadataTargets={obe.assessmentTargets}
                      metadataTargetActions={obe.assessmentTargetActions}
                    />
                  </div>
                ))}
              </div>
            </div>
          </BuilderModalLayer>
        )}
        {isAiGenOpen && (
          <AiActivityGeneratorModal
            lessonId={lessonId}
            slideId={slide.id}
            slideNumber={slide.slide_number}
            slideActivities={slideActivities}
            onClose={() => setIsAiGenOpen(false)}
          />
        )}
    </div>
  );
}

function BlockEditModal({
  lessonId, slideId, block, blockIndex, blockCount, onClose
}: {
  lessonId: string; slideId: string; block: LessonBlock; blockIndex: number; blockCount: number; onClose: () => void;
}) {
  return (
    <BuilderModalLayer label={`Edit ${labelForBlockType(block.block_type)} content block`}>
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-auto rounded-xl bg-surface p-4 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-moss">Edit content block</p>
            <h3 className="mt-1 text-lg font-semibold">{labelForBlockType(block.block_type)}</h3>
            <p className="mt-1 break-all text-xs text-[var(--br-text-muted)] sm:truncate">{blockSummary(block)}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5" aria-label="Close block editor"><X size={16} /></button>
        </div>
        <div className="mt-4 grid gap-4">
          <form action={updateLessonBlock.bind(null, lessonId, block.id)} data-busy-message="Saving block..." className="grid gap-3">
            <label className="text-sm">
              Block type
              <select name="blockType" defaultValue={block.block_type} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">
                {sortedBlockTypes.map((type) => <option key={type} value={type}>{labelForBlockType(type)}</option>)}
              </select>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--br-border)] p-3 text-sm">
              <input type="checkbox" name="hiddenFromLearners" defaultChecked={asRecord(block.content).hidden_from_learners === true} className="mt-0.5 size-4 rounded border-[var(--br-border)] accent-[var(--br-danger)]" />
              <span><span className="block font-semibold text-ink">Hide block from learners</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Keep it in the builder; learners won’t see it.</span></span>
            </label>
            <SavedBlockBackgroundColorsProvider lessonId={lessonId}>
              <BlockFields blockType={block.block_type} content={block.content} lessonId={lessonId} blockId={block.id} />
            </SavedBlockBackgroundColorsProvider>
            <div className="flex flex-wrap items-center gap-2">
              <button className="rounded-md bg-moss px-4 py-2 text-sm font-semibold text-on-dark">Save block</button>
              <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm hover:bg-black/5">Close</button>
            </div>
          </form>
          <div className="flex flex-wrap gap-2 border-t border-[var(--br-border)] pt-3">
            <form action={moveLessonBlock.bind(null, lessonId, slideId, block.id, "up")} data-busy-message="Moving block...">
              <button disabled={blockIndex === 0} className="inline-flex items-center gap-2 rounded-md border border-[var(--br-border)] px-3 py-2 text-xs font-medium hover:bg-black/5 disabled:opacity-35"><ArrowUp size={14} /> Up</button>
            </form>
            <form action={moveLessonBlock.bind(null, lessonId, slideId, block.id, "down")} data-busy-message="Moving block...">
              <button disabled={blockIndex === blockCount - 1} className="inline-flex items-center gap-2 rounded-md border border-[var(--br-border)] px-3 py-2 text-xs font-medium hover:bg-black/5 disabled:opacity-35"><ArrowDown size={14} /> Down</button>
            </form>
            <form action={deleteLessonBlock.bind(null, lessonId, slideId, block.id)} data-busy-message="Deleting block...">
              <DeleteButton
                title="Delete block?"
                message="This content block will be permanently removed from this slide."
                isSoftDelete={false}
                className="inline-flex items-center gap-2 rounded-md border border-coral/30 px-3 py-2 text-xs font-medium text-coral hover:bg-coral/10"
              >
                <Trash2 size={14} /> Delete block
              </DeleteButton>
            </form>
          </div>
        </div>
      </div>
      {block.block_type === "READING" ? <BuilderTextToolbar /> : null}
    </BuilderModalLayer>
  );
}

function ActivityMoveCopyControls({ lessonId, activity, currentSlide, slides, activities }: {
  lessonId: string; activity: Activity; currentSlide: Slide; slides: Slide[]; activities: Activity[];
}) {
  function handleTargetSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const formData = new FormData(form);
    const targetSlideId = String(formData.get("slideId") || "");
    const hasExisting = activities.some((item) => item.slide_id === targetSlideId && item.id !== activity.id);
    const replaceInput = form.elements.namedItem("replaceExisting") as HTMLInputElement | null;
    if (replaceInput) replaceInput.value = "false";
    if (hasExisting && window.confirm("That slide already has an activity. Replace existing activities? Choose Cancel to keep both.")) {
      if (replaceInput) replaceInput.value = "true";
    }
  }
  return (
    <div className="min-w-0 max-w-full overflow-hidden rounded-lg border border-[var(--br-border)] bg-surface-muted p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">{lessonActivityDefinition(activity.activity_type)?.label ?? activity.activity_type.replaceAll("_", " ")}</p>
      <form action={moveOrCopySlideActivityToSlide.bind(null, lessonId, activity.id)} onSubmit={handleTargetSubmit} data-busy-message="Updating activity..." className="mt-2 min-w-0">
        <input type="hidden" name="replaceExisting" value="false" />
        <div className="grid min-w-0 grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-2">
          <select name="mode" defaultValue="move" aria-label="Move or copy" className="min-w-0 max-w-full rounded-md border border-[var(--br-border)] bg-surface px-2 py-2 text-sm"><option value="move">Move</option><option value="copy">Copy</option></select>
          <select name="slideId" defaultValue={currentSlide.id} aria-label="Target slide" className="min-w-0 max-w-full truncate rounded-md border border-[var(--br-border)] bg-surface px-2 py-2 text-sm">
            {slides.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.title}</option>)}
          </select>
          <button className="whitespace-nowrap rounded-md bg-dark px-3 py-2 text-sm font-semibold text-on-dark">Apply</button>
        </div>
      </form>
    </div>
  );
}

function ActivityBankModal({ lessonId, slide, slides, activities, onClose }: {
  lessonId: string; slide: Slide; slides: Slide[]; activities: Activity[]; onClose: () => void;
}) {
  return (
    <BuilderModalLayer label="Activity bank">
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-auto rounded-xl bg-surface p-4 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-moss">Activity bank</p>
            <h3 className="mt-1 text-lg font-semibold">Copy an activity to this slide</h3>
            <p className="mt-1 text-sm text-[var(--br-text-muted)]">The original activity stays where it is.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5" aria-label="Close activity bank"><X size={16} /></button>
        </div>
        <ActivityBank lessonId={lessonId} slide={slide} slides={slides} activities={activities} />
      </div>
    </BuilderModalLayer>
  );
}

function ActivityBank({ lessonId, slide, slides, activities }: {
  lessonId: string; slide: Slide; slides: Slide[]; activities: Activity[];
}) {
  const available = activities.filter((activity) => activity.slide_id !== slide.id);
  if (!available.length) return null;
  const slideTitleById = new Map(slides.map((item, index) => [item.id, `${index + 1}. ${item.title}`]));
  return (
    <div className="mt-4 grid gap-2">
      {available.map((activity) => (
        <form key={activity.id} action={copySlideActivityToSlide.bind(null, lessonId, activity.id)} data-busy-message="Copying activity..." className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface p-3 text-sm">
          <div className="min-w-0">
            <p className="font-semibold">{lessonActivityDefinition(activity.activity_type)?.label ?? activity.activity_type.replaceAll("_", " ")}</p>
            <p className="truncate text-xs text-[var(--br-text-muted)]">Currently on {activity.slide_id ? slideTitleById.get(activity.slide_id) ?? `slide ${activity.slides?.slide_number ?? activity.slide_number}` : `slide ${activity.slide_number}`}</p>
          </div>
          <input type="hidden" name="slideId" value={slide.id} />
          <input type="hidden" name="replaceExisting" value="false" />
          <button className="rounded-md border border-[var(--br-border)] px-3 py-2 text-xs font-semibold hover:bg-black/5">Use here</button>
        </form>
      ))}
    </div>
  );
}

function labelForBlockType(type: string) {
  const labels: Record<string, string> = {
    HEADING: "Heading", TEXT: "Text", BULLETS: "Bullet points", INSTRUCTION: "Instruction", REVIEW_CHECKLIST: "Review checklist", QUOTE: "Quote",
    CALLOUT: "Callout", STICKY_NOTE: "Sticky note", CLUES: "Clues", IMAGE: "Image", IMAGE_TEXT: "Image + Text", IMAGE_ANNOTATION: "Image annotations",
    AUDIO: "Audio", VIDEO: "Video", DIVIDER: "Divider", SPACE: "Space",
    VOCABULARY: "Vocabulary list", GRAMMAR: "Grammar",
    READING: "Reading passage", DIALOGUE: "Dialogue",
    FLASHCARD: "Flashcard", TABLE: "Table", COMMON_MISTAKE: "Common mistake", CONTRAST_PAIR: "Contrast pair", STEPS: "Steps",
  };
  return labels[type] ?? type;
}

const sortedBlockTypes = [...blockTypes].sort((left, right) =>
  labelForBlockType(left).localeCompare(labelForBlockType(right), undefined, { sensitivity: "base" }),
);

function blockSummary(block: LessonBlock) {
  const data = asRecord(block.content);
  if (block.block_type === "TABLE") {
    const colCount = Array.isArray(data.headers) ? data.headers.length : 0;
    const rowCount = Array.isArray(data.rows) ? data.rows.length : 0;
    const caption = asString(data.caption);
    return caption || `${colCount} column${colCount === 1 ? "" : "s"} \u00d7 ${rowCount} row${rowCount === 1 ? "" : "s"}`;
  }
  if (block.block_type === "COMMON_MISTAKE") {
    const exampleCount = Array.isArray(data.examples) ? data.examples.length : 0;
    return asString(data.title) || `${exampleCount} example${exampleCount === 1 ? "" : "s"}`;
  }
  if (block.block_type === "CONTRAST_PAIR") {
    const count = Array.isArray(data.pairs) ? data.pairs.length : 0;
    return asString(data.title) || `${count} pair${count === 1 ? "" : "s"}`;
  }
  return asString(data.text ?? data.title ?? data.body ?? data.heading ?? data.path ?? data.src ?? data.url ?? data.word ?? data.prompt ?? "");
}

const TEXT_ALIGN_OPTIONS = [
  { value: "left", label: "Align left", icon: AlignLeft },
  { value: "center", label: "Align center", icon: AlignCenter },
  { value: "right", label: "Align right", icon: AlignRight },
];

const VERTICAL_ALIGN_OPTIONS = [
  { value: "top", label: "Align top", icon: AlignVerticalJustifyStart },
  { value: "middle", label: "Align middle", icon: AlignVerticalJustifyCenter },
  { value: "bottom", label: "Align bottom", icon: AlignVerticalJustifyEnd },
];

function glossaryWordFound(passage: string, word: string) {
  const term = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!term) return false;
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${term}(?=$|[^\\p{L}\\p{N}])`, "iu").test(passage);
}

const READING_ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Mt|vs|e\.g|i\.e|etc|U\.S|No)\./gi;

function splitReadingSentences(value: string) {
  const protectedText = value.replace(READING_ABBREVIATIONS, (match) => match.replace(/\./g, "\u0001"));
  const matches = protectedText.match(/[^.!?।]+(?:[.!?।]+["'”’»)]*)|[^.!?।]+$/g) ?? [];
  return matches.map((sentence) => sentence.replace(/\u0001/g, ".").trim()).filter(Boolean);
}

function readingUnits(value: string, mode: ReadingPairingMode) {
  return mode === "line" ? value.replace(/\r\n/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean) : splitReadingSentences(value);
}

function buildReadingPairs(original: string, translation: string, mode: ReadingPairingMode) {
  const originals = readingUnits(original, mode);
  const translations = readingUnits(translation, mode);
  if (mode === "line" && originals.length !== translations.length) return null;
  return Array.from({ length: Math.max(originals.length, translations.length) }, (_, index) => ({ id: `sentence-${index + 1}`, original: originals[index] ?? "", translation: translations[index] ?? "" }));
}

const CONTRAST_COLOR_PRESETS = [
  { value: "#0f766e", label: "Moss" },
  { value: "#2563eb", label: "Blue" },
  { value: "#111827", label: "Midnight" },
  { value: "#f97316", label: "Coral" },
  { value: "#12b981", label: "Green" },
  { value: "#7c3aed", label: "Violet" },
];

function AlignmentGroup({ label, name, value, options }: {
  label: string;
  name: string;
  value: string;
  options: { value: string; label: string; icon: typeof AlignLeft }[];
}) {
  return (
    <div className="text-sm">
      {label}
      <div className="mt-1 inline-flex gap-1 rounded-md border border-[var(--br-border)] bg-surface p-1">
        {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => (
          <label key={optionValue} title={optionLabel} className="cursor-pointer">
            <input type="radio" name={name} value={optionValue} defaultChecked={value === optionValue} className="peer sr-only" />
            <span className="flex size-8 items-center justify-center rounded text-[var(--br-text-muted)] transition hover:bg-black/5 peer-checked:bg-moss peer-checked:text-on-dark peer-checked:hover:bg-moss">
              <Icon size={15} />
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

type FlashcardDraft = { imagePath: string; word: string; phonetic: string; audioPath: string; bengaliTranslation: string; meaning: string; examples: string };

function FlashcardEditor({ data, lessonId }: { data: Record<string, unknown>; lessonId: string }) {
  const initialCards = Array.isArray(data.cards) && data.cards.length ? data.cards as Record<string, unknown>[] : [data];
  const [flashcards, setFlashcards] = useState<FlashcardDraft[]>(() => initialCards.map((card) => ({
    imagePath: asString(card.image_path), word: asString(card.word), phonetic: asString(card.phonetic),
    audioPath: asString(card.audio_path), bengaliTranslation: asString(card.bengali_translation ?? card.bengaliTranslation), meaning: asString(card.meaning),
    examples: Array.isArray(card.examples) ? card.examples.map(String).join("\n") : ""
  })));
  const voiceSettings = useVoiceGenerationPreferences({ provider: "auto", languageCode: "en-US", voiceName: "Aoede", style: "Natural", pace: "Natural", locked: false });
  const updateCard = (index: number, patch: Partial<FlashcardDraft>) => setFlashcards((cards) => cards.map((card, cardIndex) => cardIndex === index ? { ...card, ...patch } : card));

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Flashcard type<select name="card_type" defaultValue={asString(data.card_type) || "IMAGE"} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"><option value="IMAGE">Image cards</option><option value="CARD">Text cards</option></select></label>
        <label className="text-sm">Front side<select name="front_side" defaultValue={asString(data.front_side) || "IMAGE"} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"><option value="IMAGE">Image front</option><option value="DETAIL">Detail front</option><option value="WORD">Word front</option></select></label>
      </div>
      <div className="grid gap-3">
        {flashcards.map((card, index) => (
          <div key={index} className="rounded-lg border border-[var(--br-border)] bg-surface-muted p-3">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Card {index + 1}</p>
              {flashcards.length > 1 ? <button type="button" onClick={() => setFlashcards((current) => current.filter((_, i) => i !== index))} className="text-xs font-semibold text-coral">Remove</button> : null}
            </div>
            <div className="grid gap-3">
              <label className="text-sm">Image URL<input name="flashcard_image_path" value={card.imagePath} onChange={(event) => updateCard(index, { imagePath: event.target.value })} placeholder="https://..." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <BlockMediaUploader type="image" lessonId={lessonId} currentSrc={card.imagePath} onUploaded={(url) => updateCard(index, { imagePath: url })} />
                <div className="min-w-0">
                  <MediaRecorderInput type="audio" multiple={false} lessonId={lessonId} value={card.audioPath} onChange={(url) => updateCard(index, { audioPath: url })} label="Audio" headerAction={<FlashcardAudioGenerator lessonId={lessonId} word={card.word} settings={voiceSettings} onSaved={(url) => updateCard(index, { audioPath: url })} />} />
                  <input type="hidden" name="flashcard_audio_path" value={card.audioPath} />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Word or phrase<input name="flashcard_word" value={card.word} onChange={(event) => updateCard(index, { word: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
                <label className="text-sm">Phonetic <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="flashcard_phonetic" value={card.phonetic} onChange={(event) => updateCard(index, { phonetic: event.target.value })} placeholder="/fəˈnetɪk/" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              </div>
              <label className="text-sm">Bengali translation <span className="font-normal text-[var(--br-text-muted)]">(optional; not used for audio)</span><input name="flashcard_bengali_translation" value={card.bengaliTranslation} onChange={(event) => updateCard(index, { bengaliTranslation: event.target.value })} placeholder="বাংলা অনুবাদ" lang="bn" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <label className="text-sm">Meaning<textarea name="flashcard_meaning" rows={2} value={card.meaning} onChange={(event) => updateCard(index, { meaning: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <label className="text-sm">Examples <span className="font-normal text-[var(--br-text-muted)]">(one per line)</span><textarea name="flashcard_examples" rows={3} value={card.examples} onChange={(event) => updateCard(index, { examples: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setFlashcards((cards) => [...cards, { imagePath: "", word: "", phonetic: "", audioPath: "", bengaliTranslation: "", meaning: "", examples: "" }])} className="w-fit rounded-md border border-[var(--br-border)] px-4 py-2 text-sm font-semibold hover:bg-black/5">Add card</button>
      </div>
    </div>
  );
}

// ── BlockFields ────────────────────────────────────────────────────────────────
function BlockFields({ blockType, content, lessonId, blockId }: { blockType: string; content: Json; lessonId: string; blockId: string }) {
  const data = asRecord(content);
  const [blockBackgroundColor, setBlockBackgroundColor] = useState(() => /^#[0-9a-fA-F]{6}$/.test(asString(data.block_background_color)) ? asString(data.block_background_color) : "");
  const [imagePairPaths, setImagePairPaths] = useState(() => [asString(data.left_path), asString(data.right_path)]);
  const [tongueTwisters, setTongueTwisters] = useState(() => {
    const items = Array.isArray(data.items) ? data.items as Record<string, unknown>[] : [];
    return (items.length ? items.slice(0, 1) : [{}]).map((item) => ({
      text: asString(item.text),
      highlights: Array.isArray(item.highlights) ? item.highlights.map(String).join(", ") : "",
      audioPath: asString(item.audio_path),
    }));
  });
  const [tongueAudioPaths, setTongueAudioPaths] = useState(() => tongueTwisters.map((item) => item.audioPath));
  const [imagePath, setImagePath] = useState(
    blockType === "FLASHCARD" ? asString(data.image_path) :
    blockType === "IMAGE_TEXT" ? asString(data.image_path) :
    asString(data.path ?? data.src ?? data.url)
  );
  const [audioPath, setAudioPath] = useState(
    blockType === "FLASHCARD" ? asString(data.audio_path) : asString(data.path ?? data.src ?? data.url)
  );
  const [videoPath, setVideoPath] = useState(asString(data.url ?? data.src));
  const [annotationMarkerSize, setAnnotationMarkerSize] = useState(() => Math.min(64, Math.max(20, Number(data.marker_size) || 32)));
  const [annotationMarkers, setAnnotationMarkers] = useState(() => Array.isArray(data.markers) ? (data.markers as Record<string, unknown>[]).map((marker, index) => ({
    id: asString(marker.id) || `marker-${index + 1}`,
    x: Number(marker.x) || 50,
    y: Number(marker.y) || 50,
    label: asString(marker.label),
    detail: asString(marker.detail),
    example: asString(marker.example),
    audioUrl: asString(marker.audio_url)
  })) : []);
  const [tableHeaders, setTableHeaders] = useState<string[]>(() =>
    Array.isArray(data.headers) && data.headers.length ? data.headers.map(String) : ["Column 1", "Column 2"]
  );
  const [tableHeadersBn, setTableHeadersBn] = useState<string[]>(() => Array.isArray(data.headers_bn) && data.headers_bn.length ? data.headers_bn.map(String) : (Array.isArray(data.headers) && data.headers.length ? data.headers : ["Column 1", "Column 2"]).map(() => ""));
  const [tableRows, setTableRows] = useState<string[][]>(() => {
    const headers = Array.isArray(data.headers) && data.headers.length ? data.headers.map(String) : ["Column 1", "Column 2"];
    const rows = Array.isArray(data.rows) ? data.rows : [];
    return rows.length
      ? rows.map((row) => headers.map((_, index) => asString(Array.isArray(row) ? row[index] : "")))
      : [headers.map(() => ""), headers.map(() => "")];
  });
  const [tableRowsBn, setTableRowsBn] = useState<string[][]>(() => Array.isArray(data.rows_bn) && data.rows_bn.length ? (data.rows_bn as unknown[]).map((row) => Array.isArray(row) ? row.map(String) : []) : Array.from({ length: Array.isArray(data.rows) && data.rows.length ? data.rows.length : 2 }, () => (Array.isArray(data.headers) && data.headers.length ? data.headers : ["Column 1", "Column 2"]).map(() => "")));
  const [tableMerges, setTableMerges] = useState<TableMergeRegion[]>(() => Array.isArray(data.merged_regions) ? data.merged_regions as TableMergeRegion[] : []);
  const [tableMobileLayout, setTableMobileLayout] = useState<"stacked" | "horizontal">(() =>
    asString(data.mobile_layout) === "horizontal" ? "horizontal" : "stacked"
  );
  const tableHeaderFill = asString(data.header_fill) || "var(--br-info)";
  const [contrastPairs, setContrastPairs] = useState(() => {
    const pairs = Array.isArray(data.pairs) ? data.pairs as Record<string, unknown>[] : [];
    return (pairs.length ? pairs : [{}]).map((pair) => ({
      title: asString(pair.title), context: asString(pair.context),
      leftTerm: asString(pair.left_term), leftMeaning: asString(pair.left_meaning), leftPattern: asString(pair.left_pattern), leftExamples: Array.isArray(pair.left_examples) ? pair.left_examples.map(String).join("\n") : "",
      leftColor: asString(pair.left_color) || "var(--br-brand)", rightTerm: asString(pair.right_term), rightMeaning: asString(pair.right_meaning), rightPattern: asString(pair.right_pattern), rightExamples: Array.isArray(pair.right_examples) ? pair.right_examples.map(String).join("\n") : "",
      rightColor: asString(pair.right_color) || "var(--br-info)",
      keyDifference: asString(pair.key_difference), commonMistake: asString(pair.common_mistake)
    }));
  });
  const [steps, setSteps] = useState(() => {
    const items = Array.isArray(data.steps) ? data.steps as Record<string, unknown>[] : [];
    return (items.length ? items : [{}]).map((step) => ({
      title: asString(step.title),
      description: asString(step.description)
    }));
  });
  const [readingGlossary, setReadingGlossary] = useState<ReadingGlossaryEntry[]>(() => {
    const entries = Array.isArray(data.glossary) ? data.glossary as Record<string, unknown>[] : [];
    return entries.map((entry) => ({
      word: asString(entry.word), meaning: asString(entry.meaning), bengaliMeaning: asString(entry.bengali_meaning ?? entry.bengaliMeaning),
      ipa: asString(entry.ipa), wordClass: asString(entry.word_class ?? entry.wordClass), example: asString(entry.example), note: asString(entry.note)
    }));
  });
  const [readingPassage, setReadingPassage] = useState(() => asString(data.passage ?? data.text));
  const [readingTranslation, setReadingTranslation] = useState(() => asString(data.translation));
  const [readingPairingMode, setReadingPairingMode] = useState<ReadingPairingMode>(() => data.pairing_mode === "line" ? "line" : "sentence");
  const [readingSentencePairs, setReadingSentencePairs] = useState<ReadingSentencePair[]>(() => {
    const pairs = Array.isArray(data.sentence_pairs) ? data.sentence_pairs as Record<string, unknown>[] : [];
    const savedPairs = pairs.map((pair, index) => ({ id: asString(pair.id) || `sentence-${index + 1}`, original: asString(pair.original), translation: asString(pair.translation) })).filter((pair) => pair.original || pair.translation);
    return savedPairs.length ? savedPairs : (asString(data.translation) ? (buildReadingPairs(asString(data.passage ?? data.text), asString(data.translation), data.pairing_mode === "line" ? "line" : "sentence") ?? []) : []);
  });
  const [editingGlossaryIndex, setEditingGlossaryIndex] = useState<number | null>(null);

  if (blockType === "HEADING") {
    return (
      <div className="grid gap-3">
        <BilingualBlockFields kind="heading" data={data} />
        <AlignmentGroup label="Text alignment" name="text_align" value={asString(data.text_align) || "left"} options={TEXT_ALIGN_OPTIONS} />
      </div>
    );
  }
  if (blockType === "TEXT") {
    return (
      <div className="grid gap-3">
        <BilingualBlockFields kind="text" data={data} />
        <AlignmentGroup label="Text alignment" name="text_align" value={asString(data.text_align) || "left"} options={TEXT_ALIGN_OPTIONS} />
      </div>
    );
  }
  if (blockType === "DIVIDER") {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Line style<select name="line_style" defaultValue={asString(data.line_style) || "solid"} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"><option value="solid">Straight line</option><option value="dotted">Dotted line</option></select></label>
        <label className="text-sm">Line width <span className="font-normal text-[var(--br-text-muted)]">(25–100%)</span><input name="line_width" type="number" min="25" max="100" step="5" defaultValue={Number(data.line_width) || 100} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      </div>
    );
  }
  if (blockType === "SPACE") {
    const height = Math.min(100, Math.max(0, Number(data.height) || 0));
    return (
      <div className="grid gap-3">
        <label className="text-sm">Space height <span className="font-normal text-[var(--br-text-muted)]">(0–100 px)</span><input name="height" type="range" min="0" max="100" step="1" defaultValue={height} className="mt-2 w-full accent-[var(--br-action)]" aria-label="Space height in pixels" /></label>
        <div className="rounded-lg border border-dashed border-[var(--br-action)]/45 bg-[var(--br-action)]/5 px-3 py-2 text-xs text-[var(--br-text-muted)]">This block adds vertical breathing room between content blocks. The space is invisible to learners.</div>
      </div>
    );
  }
  if (blockType === "INSTRUCTION") {
    return (
      <div className="grid gap-3">
        <BilingualBlockFields kind="instruction" data={data} />
      </div>
    );
  }
  if (blockType === "BULLETS") {
    return (
      <div className="grid gap-3">
        <BilingualBlockFields kind="bullets" data={data} />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="reveal_hidden" defaultChecked={data.reveal_hidden === true} className="mt-0.5 size-4 rounded border-[var(--br-border)]" /><span><span className="font-semibold">Hide bullets until revealed</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Learners will see the title and a Reveal button first.</span></span></label>
      </div>
    );
  }
  if (blockType === "REVIEW_CHECKLIST") {
    return (
      <div className="rounded-2xl border border-[var(--br-brand)]/20 bg-gradient-to-br from-[var(--br-brand)]/[0.04] via-surface to-[var(--br-success)]/[0.04] p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[var(--br-brand)] text-on-dark"><CheckCircle2 size={18} /></span><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--br-brand)]">Learner reflection</p><p className="mt-0.5 text-xs text-[var(--br-text-muted)]">Help learners review what they can do.</p></div></div>
        <div className="grid gap-3">
          <label className="text-sm font-semibold text-ink">Checklist title<input name="title" defaultValue={asString(data.title)} placeholder="I can now…" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label>
          <label className="text-sm font-semibold text-ink">Introductory text <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea name="intro" rows={2} defaultValue={asString(data.intro)} placeholder="Check each statement you can do confidently." className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label>
          <label className="text-sm font-semibold text-ink">Review statements <span className="font-normal text-[var(--br-text-muted)]">(one per line)</span><textarea name="items" rows={6} defaultValue={lines(data.items)} placeholder="I can introduce myself.\nI can ask a follow-up question." className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label>
          <label className="flex items-start gap-2 rounded-xl border border-[var(--br-brand)]/15 bg-white/70 p-3 text-sm"><input type="checkbox" name="require_completion" defaultChecked={data.require_completion === true} className="mt-0.5 size-4 rounded border-[var(--br-border)] accent-[var(--br-brand)]" /><span><span className="font-semibold text-ink">Require every item before lesson completion</span><span className="mt-0.5 block text-xs leading-5 text-[var(--br-text-muted)]">The Complete lesson button stays disabled until learners check all statements.</span></span></label>
        </div>
      </div>
    );
  }
  if (blockType === "QUOTE") {
    return (
      <div className="grid gap-3">
        <BlockBackgroundColorPicker label="Background" name="block_background_color" value={blockBackgroundColor} onChange={setBlockBackgroundColor} />
        <BilingualFieldEditor label="Quote" english={<><label className="text-sm">Quote text<textarea name="body" rows={3} defaultValue={asString(data.body ?? data.text)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Attribution (optional)<input name="attribution" defaultValue={asString(data.attribution)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></>} bengali={<><label className="text-sm">উদ্ধৃতি<textarea name="body_bn" lang="bn" rows={3} defaultValue={asString(data.body_bn)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">উদ্ধৃতির বক্তা (ঐচ্ছিক)<input name="attribution_bn" lang="bn" defaultValue={asString(data.attribution_bn)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></>} />
        <AlignmentGroup label="Text alignment" name="text_align" value={asString(data.text_align) || "left"} options={TEXT_ALIGN_OPTIONS} />
      </div>
    );
  }
  if (blockType === "CALLOUT") {
    return (
      <div className="grid gap-3">
        <CalloutLanguageFields data={data} />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="reveal_hidden" defaultChecked={data.reveal_hidden === true} className="mt-0.5 size-4 rounded border-[var(--br-border)]" /><span><span className="font-semibold">Hide text until revealed</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Learners will see the callout title and a Reveal button first.</span></span></label>
        <AlignmentGroup label="Text alignment" name="text_align" value={asString(data.text_align) || "left"} options={TEXT_ALIGN_OPTIONS} />
      </div>
    );
  }
  if (blockType === "STICKY_NOTE") {
    return (
      <div className="rounded-2xl border border-[var(--br-action)]/20 bg-[var(--br-brand-soft)]/25 p-4 sm:p-5">
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--br-action)]">Sticky note</p>
        <div className="grid gap-3">
          <label className="text-sm font-semibold text-ink">Title <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="title" defaultValue={asString(data.title)} placeholder="Remember this" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label>
          <label className="text-sm font-semibold text-ink">Note text <textarea name="body" rows={5} defaultValue={asString(data.body)} placeholder="Use ‘could’ for polite requests." className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label>
          <label className="text-sm font-semibold text-ink">Card size <span className="font-normal text-[var(--br-text-muted)]">(smaller or larger square)</span><input name="card_size" type="range" min="55" max="100" step="1" defaultValue={Number(data.card_size) || 100} className="mt-2 w-full accent-[var(--br-action)]" /></label>
        </div>
      </div>
    );
  }
  if (blockType === "CLUES") {
    return (
      <div className="grid gap-3">
        <BilingualFieldEditor label="Clues" english={<><label className="text-sm">Title (optional)<input name="title" defaultValue={asString(data.title)} placeholder="Clues" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Clue items (one item per line)<textarea name="items" rows={6} defaultValue={lines(data.items)} placeholder="although\nfor example\nhowever" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></>} bengali={<><label className="text-sm">শিরোনাম (ঐচ্ছিক)<input name="title_bn" lang="bn" defaultValue={asString(data.title_bn)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">সূত্র (প্রতি লাইনে একটি)<textarea name="items_bn" lang="bn" rows={6} defaultValue={lines(data.items_bn)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></>} />
        <p className="rounded-lg border border-[var(--br-action)]/20 bg-[var(--br-action)]/5 px-3 py-2 text-xs leading-5 text-[var(--br-text-muted)]">Learners will see the clues as clean CTA-bordered boxes in a responsive grid.</p>
      </div>
    );
  }
  if (blockType === "IMAGE") {
    return (
      <div className="grid gap-3">
        <label className="text-sm">Image URL<input name="path" value={imagePath} onChange={(e) => setImagePath(e.target.value)} placeholder="https://\u2026 or upload below" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <BlockMediaUploader type="image" lessonId={lessonId} currentSrc={imagePath} onUploaded={(url) => setImagePath(url)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Alt text<input name="alt" defaultValue={asString(data.alt)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Caption<input name="caption" defaultValue={asString(data.caption)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        </div>
      </div>
    );
  }
  if (blockType === "IMAGE_PAIR") {
    return <div className="grid gap-4">{(["left", "right"] as const).map((side, index) => <div key={side} className="rounded-xl border border-[var(--br-brand)]/20 bg-[var(--br-brand-soft)]/20 p-3 sm:p-4"><p className="mb-3 text-sm font-black text-[var(--br-brand)]">Image {index + 1}</p><label className="text-sm">Image URL<input name={`${side}_path`} value={imagePairPaths[index]} onChange={(event) => setImagePairPaths((current) => current.map((value, pathIndex) => pathIndex === index ? event.target.value : value))} placeholder="https://… or upload below" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><BlockMediaUploader type="image" lessonId={lessonId} currentSrc={imagePairPaths[index]} onUploaded={(url) => setImagePairPaths((current) => current.map((value, pathIndex) => pathIndex === index ? url : value))} /><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Alt text<input name={`${side}_alt`} defaultValue={asString(data[`${side}_alt`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Caption<input name={`${side}_caption`} defaultValue={asString(data[`${side}_caption`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></div></div>)}</div>;
  }
  if (blockType === "TONGUE_TWISTER") {
    const updateTwister = (index: number, key: string, value: unknown) => setTongueTwisters((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
    return <div className="grid gap-4">
      <label className="text-sm">Block title<input name="title" defaultValue={asString(data.title)} placeholder="Tongue Twister Challenge" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="text-sm">Instruction <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea name="instruction" rows={2} defaultValue={asString(data.instruction)} placeholder="Start slowly, then build up your speed." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <input type="hidden" name="items_json" value={JSON.stringify(tongueTwisters.slice(0, 1).map((item, index) => ({ text: item.text, audio_path: tongueAudioPaths[index] || "", highlights: item.highlights.split(",").map((value) => value.trim()).filter(Boolean) })))} />
      {tongueTwisters.slice(0, 1).map((item, index) => <div key={index} className="rounded-xl border border-[var(--br-brand)]/20 bg-[var(--br-brand-soft)]/20 p-3 sm:p-4">
        <div className="grid gap-3"><label className="text-sm">Tongue-twister text<textarea value={item.text} onChange={(event) => updateTwister(index, "text", event.target.value)} rows={3} placeholder="She sells sea shells by the sea shore." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Words to highlight <span className="font-normal text-[var(--br-text-muted)]">(comma-separated)</span><input value={item.highlights} onChange={(event) => updateTwister(index, "highlights", event.target.value)} placeholder="s, sh" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></div><div><p className="text-sm font-semibold">Model audio</p><p className="mb-1 text-xs text-[var(--br-text-muted)]">Record or upload the example learners will hear at three speeds.</p><BlockMediaUploader type="audio" lessonId={lessonId} currentSrc={tongueAudioPaths[index] || ""} onUploaded={(url) => setTongueAudioPaths((current) => current.map((value, audioIndex) => audioIndex === index ? url : value))} /></div></div>
      </div>)}
    </div>;
  }
  if (blockType === "IMAGE_TEXT") {
    return (
      <div className="grid gap-3">
        <label className="text-sm">
          Image position
          <select name="image_position" defaultValue={asString(data.image_position) || "left"} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">
            <option value="left">Image on left</option>
            <option value="right">Image on right</option>
          </select>
        </label>
        <label className="text-sm">
          Image URL
          <input name="image_path" value={imagePath} onChange={(e) => setImagePath(e.target.value)} placeholder="https://\u2026 or upload below" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
        </label>
        <BlockMediaUploader type="image" lessonId={lessonId} currentSrc={imagePath} onUploaded={(url) => setImagePath(url)} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Alt text <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="alt" defaultValue={asString(data.alt)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Caption <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="caption" defaultValue={asString(data.caption)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        </div>
        <label className="text-sm">Heading <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="heading" defaultValue={asString(data.heading)} placeholder="Section heading" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="text-sm">Body text<textarea name="body" rows={4} defaultValue={asString(data.body)} placeholder="Supporting text alongside the image\u2026" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <AlignmentGroup label="Text alignment" name="text_align" value={asString(data.text_align) || "left"} options={TEXT_ALIGN_OPTIONS} />
          <AlignmentGroup label="Vertical alignment (vs. image)" name="vertical_align" value={asString(data.vertical_align) || "middle"} options={VERTICAL_ALIGN_OPTIONS} />
        </div>
      </div>
    );
  }
  if (blockType === "IMAGE_ANNOTATION") {
    return (
      <ImageAnnotationFields
        data={data}
        imagePath={imagePath}
        setImagePath={setImagePath}
        markers={annotationMarkers}
        setMarkers={setAnnotationMarkers}
        markerSize={annotationMarkerSize}
        setMarkerSize={setAnnotationMarkerSize}
        lessonId={lessonId}
      />
    );
  }
  if (blockType === "AUDIO") {
    return (
      <div className="grid gap-3">
        <label className="text-sm">Label<input name="label" defaultValue={asString(data.label)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <input type="hidden" name="path" value={audioPath} />
        <MediaRecorderInput type="audio" lessonId={lessonId} value={audioPath} onChange={setAudioPath} label="Audio clips" />
      </div>
    );
  }
  if (blockType === "VIDEO") {
    return (
      <div className="grid gap-3">
        <label className="text-sm">Video URL<input name="url" value={videoPath} onChange={(event) => setVideoPath(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <BlockMediaUploader type="video" lessonId={lessonId} currentSrc={videoPath} onUploaded={setVideoPath} />
        <p className="text-xs leading-5 text-[var(--br-text-muted)]">Upload MP4 or WebM for a fully BrenUp-branded player. YouTube embeds may retain YouTube-required attribution even when its controls are hidden.</p>
        <label className="text-sm">Title <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="title" defaultValue={asString(data.title)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Start time <span className="font-normal text-[var(--br-text-muted)]">(optional, e.g. 1:30 or 90)</span><input name="startTime" defaultValue={asString(data.startTime)} placeholder="0:00" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">End time <span className="font-normal text-[var(--br-text-muted)]">(optional, e.g. 2:15 or 135)</span><input name="endTime" defaultValue={asString(data.endTime)} placeholder="Keep default" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        </div>
      </div>
    );
  }
  if (blockType === "VOCABULARY") {
    const entries = Array.isArray(data.entries)
      ? (data.entries as Record<string, string>[]).map((e) => [e.word, e.pronunciation, e.meaning, e.example, e.notes].join(" | ")).join("\n")
      : Array.isArray(data.items)
      ? (data.items as Record<string, string>[]).map((e) => [e.word, e.pronunciation, e.meaning, e.example, e.notes].join(" | ")).join("\n")
      : "";
    const entriesBn = Array.isArray(data.entries_bn) ? (data.entries_bn as Record<string, string>[]).map((e) => [e.word, e.pronunciation, e.meaning, e.example, e.notes].join(" | ")).join("\n") : "";
    return <BilingualFieldEditor label="Vocabulary" english={<label className="text-sm">Vocabulary items (word | pronunciation | meaning | example | notes)<textarea name="entries" rows={6} defaultValue={entries} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 font-mono text-xs" /></label>} bengali={<label className="text-sm">বাংলা শব্দভান্ডার (শব্দ | উচ্চারণ | অর্থ | উদাহরণ | নোট)<textarea name="entries_bn" lang="bn" rows={6} defaultValue={entriesBn} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 font-mono text-xs" /></label>} />;
  }
  if (blockType === "GRAMMAR") {
    return <div className="grid gap-3"><BilingualFieldEditor label="Grammar" english={<><label className="text-sm">Title<input name="title" defaultValue={asString(data.title)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">Explanation<textarea name="explanation" rows={3} defaultValue={asString(data.explanation)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">Examples<textarea name="examples" rows={3} defaultValue={lines(data.examples)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">Notes<textarea name="notes" rows={2} defaultValue={asString(data.notes)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label></>} bengali={<><label className="text-sm">শিরোনাম<input name="title_bn" lang="bn" defaultValue={asString(data.title_bn)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">ব্যাখ্যা<textarea name="explanation_bn" lang="bn" rows={3} defaultValue={asString(data.explanation_bn)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">উদাহরণ<textarea name="examples_bn" lang="bn" rows={3} defaultValue={lines(data.examples_bn)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><label className="text-sm">নোট<textarea name="notes_bn" lang="bn" rows={2} defaultValue={asString(data.notes_bn)} className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label></>} /><label className="flex items-start gap-2 text-sm"><input type="checkbox" name="reveal_hidden" defaultChecked={data.reveal_hidden === true} className="mt-0.5 size-4 rounded border-[var(--br-border)]" /><span>Hide grammar details until revealed</span></label></div>;
  }
  if (blockType === "COMMON_MISTAKE") {
    const examples = (value: unknown) => Array.isArray(value) ? (value as Record<string, unknown>[]).map((e) => [e.context, e.incorrect, e.correct].map(asString).join(" | ")).join("\n") : "";
    const fields = (suffix: "" | "_bn", bn = false) => <><label className="text-sm">{bn ? "শিরোনাম" : "Title"}<input name={`title${suffix}`} lang={bn ? "bn" : undefined} defaultValue={asString(data[`title${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">{bn ? "প্রসঙ্গ" : "Context"}<textarea name={`context${suffix}`} lang={bn ? "bn" : undefined} rows={2} defaultValue={asString(data[`context${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">{bn ? "ভুল বাক্য" : "Wrong sentence"}<textarea name={`mistake${suffix}`} lang={bn ? "bn" : undefined} rows={2} defaultValue={asString(data[`mistake${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">{bn ? "শুদ্ধ বাক্য" : "Right sentence"}<textarea name={`correction${suffix}`} lang={bn ? "bn" : undefined} rows={2} defaultValue={asString(data[`correction${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></div><label className="text-sm">{bn ? "ব্যাখ্যা" : "Explanation"}<textarea name={`explanation${suffix}`} lang={bn ? "bn" : undefined} rows={3} defaultValue={asString(data[`explanation${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">{bn ? "মনে রাখার টিপ" : "Memory tip"}<textarea name={`tip${suffix}`} lang={bn ? "bn" : undefined} rows={2} defaultValue={asString(data[`tip${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">{bn ? "অতিরিক্ত উদাহরণ" : "Additional examples"}<textarea name={`examples${suffix}`} lang={bn ? "bn" : undefined} rows={4} defaultValue={examples(data[`examples${suffix}`])} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 font-mono text-xs" /></label></>;
    return <BilingualFieldEditor label="Common mistake" english={fields("", false)} bengali={fields("_bn", true)} />;
  }
  if (blockType === "CONTRAST_PAIR") {
    const updatePair = (index: number, key: keyof typeof contrastPairs[number], value: string) => setContrastPairs((current) => current.map((pair, pairIndex) => pairIndex === index ? { ...pair, [key]: value } : pair));
    const blankPair = { title: "", context: "", leftTerm: "", leftMeaning: "", leftPattern: "", leftExamples: "", leftColor: "var(--br-brand)", rightTerm: "", rightMeaning: "", rightPattern: "", rightExamples: "", rightColor: "var(--br-info)", keyDifference: "", commonMistake: "" };
    return (
      <div className="grid gap-3">
        <label className="text-sm">Block title<input name="title" defaultValue={asString(data.title)} placeholder="Commonly confused words" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="text-sm">Instruction <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="instruction" defaultValue={asString(data.instruction)} placeholder="Choose a pair to compare." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <BlockBackgroundColorPicker label="Background" name="block_background_color" value={blockBackgroundColor} onChange={setBlockBackgroundColor} />
        <input type="hidden" name="pairs_json" value={JSON.stringify(contrastPairs.map((pair) => ({ title: pair.title, context: pair.context || null, left_term: pair.leftTerm, left_meaning: pair.leftMeaning, left_pattern: pair.leftPattern || null, left_examples: pair.leftExamples.split(/\r?\n/).map((example) => example.trim()).filter(Boolean), left_color: pair.leftColor, right_term: pair.rightTerm, right_meaning: pair.rightMeaning, right_pattern: pair.rightPattern || null, right_examples: pair.rightExamples.split(/\r?\n/).map((example) => example.trim()).filter(Boolean), right_color: pair.rightColor, key_difference: pair.keyDifference || null, common_mistake: pair.commonMistake || null })))} />
        <div className="grid gap-3">
          {contrastPairs.map((pair, index) => <div key={index} className="rounded-xl border border-[var(--br-brand)]/20 bg-[var(--br-brand-soft)]/25 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-black text-[var(--br-brand)]">Pair {index + 1}</p>{contrastPairs.length > 1 ? <button type="button" onClick={() => setContrastPairs((current) => current.filter((_, pairIndex) => pairIndex !== index))} className="text-xs font-semibold text-coral">Remove pair</button> : null}</div>
            <div className="grid gap-3">
              <label className="text-sm">Pair title<input value={pair.title} onChange={(event) => updatePair(index, "title", event.target.value)} placeholder="Say vs. Tell" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <label className="text-sm">Context <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea value={pair.context} onChange={(event) => updatePair(index, "context", event.target.value)} rows={2} placeholder="When are these two forms easy to confuse?" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <div className="grid gap-3 md:grid-cols-2">
                {(["left", "right"] as const).map((side) => { const color = side === "left" ? pair.leftColor : pair.rightColor; const colorKey = side === "left" ? "leftColor" : "rightColor"; return <div key={side} className="rounded-lg border border-[var(--br-info)]/25 bg-surface p-3"><p className="mb-2 text-xs font-black uppercase tracking-wide text-[var(--br-info)]">{side === "left" ? "First term" : "Second term"}</p><div className="grid gap-2"><label className="text-sm">Term<input value={side === "left" ? pair.leftTerm : pair.rightTerm} onChange={(event) => updatePair(index, side === "left" ? "leftTerm" : "rightTerm", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><div className="text-sm">Card color<div className="mt-1 flex flex-wrap items-center gap-2">{CONTRAST_COLOR_PRESETS.map((preset) => <button key={preset.value} type="button" title={preset.label} onClick={() => updatePair(index, colorKey, preset.value)} className={`size-7 rounded-full border-2 ${color === preset.value ? "border-dark" : "border-transparent"}`} style={{ backgroundColor: preset.value }} aria-label={`Use ${preset.label} card color`} />)}<label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--br-text-muted)]" title="Custom card color"><input type="color" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#0f766e"} onChange={(event) => updatePair(index, colorKey, event.target.value)} className="size-7 cursor-pointer rounded border border-[var(--br-border)] p-0.5" />Custom</label></div></div><label className="text-sm">Meaning<textarea value={side === "left" ? pair.leftMeaning : pair.rightMeaning} onChange={(event) => updatePair(index, side === "left" ? "leftMeaning" : "rightMeaning", event.target.value)} rows={2} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Usage pattern <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input value={side === "left" ? pair.leftPattern : pair.rightPattern} onChange={(event) => updatePair(index, side === "left" ? "leftPattern" : "rightPattern", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Examples <span className="font-normal text-[var(--br-text-muted)]">(one per line)</span><textarea value={side === "left" ? pair.leftExamples : pair.rightExamples} onChange={(event) => updatePair(index, side === "left" ? "leftExamples" : "rightExamples", event.target.value)} rows={3} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></div></div>; })}
              </div>
              <label className="text-sm">Key difference<textarea value={pair.keyDifference} onChange={(event) => updatePair(index, "keyDifference", event.target.value)} rows={2} placeholder="Explain the main distinction." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              <label className="text-sm">Common mistake <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea value={pair.commonMistake} onChange={(event) => updatePair(index, "commonMistake", event.target.value)} rows={2} placeholder="Warn learners about a frequent error." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            </div>
          </div>)}
          <button type="button" onClick={() => setContrastPairs((current) => [...current, blankPair])} className="w-fit rounded-md border border-[var(--br-brand)]/30 px-4 py-2 text-sm font-semibold text-[var(--br-brand)] hover:bg-[var(--br-brand)]/10">+ Add contrast pair</button>
        </div>
      </div>
    );
  }
  if (blockType === "STEPS") {
    const updateStep = (index: number, key: "title" | "description", value: string) => setSteps((current) => current.map((step, stepIndex) => stepIndex === index ? { ...step, [key]: value } : step));
    return (
      <div className="grid gap-3">
        <label className="text-sm">Block title <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="title" defaultValue={asString(data.title)} placeholder="A simple process" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="text-sm">Instruction <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="instruction" defaultValue={asString(data.instruction)} placeholder="Follow these steps." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <input type="hidden" name="steps_json" value={JSON.stringify(steps.map((step) => ({ title: step.title.trim(), description: step.description.trim() })).filter((step) => step.title || step.description))} />
        <div className="grid gap-3">
          {steps.map((step, index) => (
            <div key={index} className="rounded-xl border border-[var(--br-brand)]/20 bg-[var(--br-brand-soft)]/25 p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-black text-[var(--br-brand)]">Step {index + 1}</p>{steps.length > 1 ? <button type="button" onClick={() => setSteps((current) => current.filter((_, stepIndex) => stepIndex !== index))} className="text-xs font-semibold text-coral">Remove</button> : null}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Step title<input value={step.title} onChange={(event) => updateStep(index, "title", event.target.value)} placeholder="Greet" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
                <label className="text-sm">Description<textarea value={step.description} onChange={(event) => updateStep(index, "description", event.target.value)} rows={2} placeholder="Say hello and be friendly." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              </div>
            </div>
          ))}
          <button type="button" onClick={() => setSteps((current) => [...current, { title: "", description: "" }])} className="w-fit rounded-md border border-[var(--br-brand)]/30 px-4 py-2 text-sm font-semibold text-[var(--br-brand)] hover:bg-[var(--br-brand)]/10">+ Add step</button>
        </div>
      </div>
    );
  }
  if (blockType === "READING") {
    const updateGlossaryEntry = (index: number, key: keyof ReadingGlossaryEntry, value: string) => setReadingGlossary((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry));
    return (
      <div className="grid gap-3">
        <label className="text-sm">Title<input name="title" defaultValue={asString(data.title)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="text-sm">Passage<textarea name="passage" rows={6} value={readingPassage} onChange={(event) => setReadingPassage(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="allow_collapse" defaultChecked={data.allow_collapse === true} className="mt-0.5 accent-[var(--br-brand-strong)]" /><span><span className="font-semibold">Let learners collapse this passage</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Passages stay open by default. Turn this on to show learners an Open/Close control.</span></span></label>
        <input type="hidden" name="audio_path" value={audioPath} />
        <input type="hidden" name="questions" value={Array.isArray(data.questions) ? data.questions.map(String).join("\n") : ""} />
        <input type="hidden" name="glossary_json" value={JSON.stringify(readingGlossary.map((entry) => ({ word: entry.word.trim(), meaning: entry.meaning.trim(), bengali_meaning: entry.bengaliMeaning.trim(), ipa: entry.ipa.trim(), word_class: entry.wordClass.trim(), example: entry.example.trim(), note: entry.note.trim() })).filter((entry) => entry.word))} />
        <input type="hidden" name="translation" value={readingTranslation} />
        <input type="hidden" name="pairing_mode" value={readingPairingMode} />
        <input type="hidden" name="sentence_pairs_json" value={JSON.stringify(readingSentencePairs.filter((pair) => pair.original.trim() || pair.translation.trim()))} />
        <section className="rounded-xl border border-[var(--br-brand)]/20 bg-[var(--br-brand-soft)]/25 p-3 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-black text-[var(--br-brand)]">Click glossary</p><p className="mt-1 text-xs text-[var(--br-text-muted)]">Add words from this passage. Learners can click them for dictionary-style help.</p></div><button type="button" onClick={() => { setReadingGlossary((current) => [...current, { word: "", meaning: "", bengaliMeaning: "", ipa: "", wordClass: "", example: "", note: "" }]); setEditingGlossaryIndex(readingGlossary.length); }} className="rounded-lg bg-[var(--br-brand)] px-3 py-2 text-xs font-bold text-on-dark">+ Add word</button></div>
          {readingGlossary.length ? <div className="mt-3 grid gap-2">{readingGlossary.map((entry, index) => { const found = entry.word.trim() && glossaryWordFound(readingPassage, entry.word); return <div key={index} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-bold text-[var(--br-dark-card)]">{entry.word || "New glossary word"}</p><p className={`text-[11px] font-semibold ${found ? "text-[var(--br-success)]" : entry.word ? "text-coral" : "text-[var(--br-text-muted)]"}`}>{entry.word ? (found ? "Found in passage" : "Not found in passage") : "Add a word to connect it"}</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setEditingGlossaryIndex(index)} className="rounded-md border border-[var(--br-border)] px-2.5 py-1.5 text-xs font-bold text-[var(--br-brand)] hover:bg-[var(--br-brand)]/10">Details</button><button type="button" onClick={() => setReadingGlossary((current) => current.filter((_, entryIndex) => entryIndex !== index))} className="rounded-md px-2 py-1.5 text-xs font-semibold text-coral hover:bg-coral/10">Remove</button></div></div>; })}</div> : <p className="mt-3 rounded-lg border border-dashed border-[var(--br-border)] bg-surface/60 px-3 py-3 text-xs text-[var(--br-text-muted)]">No glossary words yet.</p>}
          {editingGlossaryIndex !== null && readingGlossary[editingGlossaryIndex] ? <div className="fixed inset-0 z-[120] grid place-items-center bg-[var(--br-brand)]/30 p-4 backdrop-blur-sm" role="presentation" onClick={() => setEditingGlossaryIndex(null)}><div role="dialog" aria-modal="true" aria-labelledby="glossary-editor-title" className="max-h-[min(42rem,calc(100dvh-2rem))] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--br-border)] bg-surface p-4 shadow-2xl sm:p-5" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[0.14em] text-[var(--br-action)]">Glossary details</p><h4 id="glossary-editor-title" className="mt-1 text-lg font-extrabold text-[var(--br-dark-card)]">Help learners understand this word</h4></div><button type="button" onClick={() => setEditingGlossaryIndex(null)} className="rounded-full border border-[var(--br-border)] px-2.5 py-1 text-lg leading-none text-[var(--br-text-muted)]" aria-label="Close glossary details">×</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm sm:col-span-2">Word or phrase<input autoFocus value={readingGlossary[editingGlossaryIndex].word} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "word", event.target.value)} placeholder="e.g. sustainable" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Simple English meaning<textarea rows={3} value={readingGlossary[editingGlossaryIndex].meaning} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "meaning", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Bengali meaning<textarea rows={3} value={readingGlossary[editingGlossaryIndex].bengaliMeaning} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "bengaliMeaning", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">IPA pronunciation<input value={readingGlossary[editingGlossaryIndex].ipa} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "ipa", event.target.value)} placeholder="/səˈsteɪnəbəl/" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm">Word class<input value={readingGlossary[editingGlossaryIndex].wordClass} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "wordClass", event.target.value)} placeholder="adjective" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm sm:col-span-2">Example sentence<textarea rows={2} value={readingGlossary[editingGlossaryIndex].example} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "example", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label><label className="text-sm sm:col-span-2">Learner note <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea rows={2} value={readingGlossary[editingGlossaryIndex].note} onChange={(event) => updateGlossaryEntry(editingGlossaryIndex, "note", event.target.value)} placeholder="A helpful usage tip" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label></div><div className="mt-4 flex justify-end"><button type="button" onClick={() => setEditingGlossaryIndex(null)} className="rounded-lg bg-[var(--br-brand)] px-4 py-2 text-sm font-bold text-on-dark">Done</button></div></div></div> : null}
        </section>
        <ReadingSentencePairEditor passage={readingPassage} translation={readingTranslation} mode={readingPairingMode} pairs={readingSentencePairs} onModeChange={setReadingPairingMode} onTranslationChange={setReadingTranslation} onPairsChange={setReadingSentencePairs} />
        <ReadingPassageAudioControls lessonId={lessonId} passage={readingPassage} value={audioPath} onChange={setAudioPath} />
      </div>
    );
  }
  if (blockType === "DIALOGUE") return <DialogueVoiceoverEditor data={data} lessonId={lessonId} blockId={blockId} />;
  if (blockType === "FLASHCARD") return <FlashcardEditor data={data} lessonId={lessonId} />;
  if (blockType === "TABLE") {
    const addColumn = () => {
      setTableHeaders((headers) => [...headers, `Column ${headers.length + 1}`]);
      setTableHeadersBn((headers) => [...headers, ""]);
      setTableRows((rows) => rows.map((row) => [...row, ""]));
      setTableRowsBn((rows) => rows.map((row) => [...row, ""]));
    };
    const removeColumn = (column: number) => {
      setTableHeaders((headers) => headers.filter((_, index) => index !== column));
      setTableHeadersBn((headers) => headers.filter((_, index) => index !== column));
      setTableRows((rows) => rows.map((row) => row.filter((_, index) => index !== column)));
      setTableRowsBn((rows) => rows.map((row) => row.filter((_, index) => index !== column)));
      setTableMerges((regions) => regions.flatMap((region) => {
        if (column < region.startCol) return [{ ...region, startCol: region.startCol - 1 }];
        if (column >= region.startCol + region.colSpan) return [region];
        if (region.colSpan <= 1) return [];
        return [{ ...region, colSpan: region.colSpan - 1 }];
      }));
    };
    const addRow = () => { setTableRows((rows) => [...rows, tableHeaders.map(() => "")]); setTableRowsBn((rows) => [...rows, tableHeaders.map(() => "")]); };
    const removeRow = (row: number) => {
      setTableRows((rows) => rows.filter((_, index) => index !== row)); setTableRowsBn((rows) => rows.filter((_, index) => index !== row));
      setTableMerges((regions) => regions.flatMap((region) => {
        if (row < region.startRow) return [{ ...region, startRow: region.startRow - 1 }];
        if (row >= region.startRow + region.rowSpan) return [region];
        if (region.rowSpan <= 1) return [];
        return [{ ...region, rowSpan: region.rowSpan - 1 }];
      }));
    };
    const mergeCells = (region: TableMergeRegion) => {
      const occupied = (values: string[][]) => values.some((line, ri) => line.some((cell, ci) => ri >= region.startRow && ri < region.startRow + region.rowSpan && ci >= region.startCol && ci < region.startCol + region.colSpan && (ri !== region.startRow || ci !== region.startCol) && cell.trim()));
      if (occupied(tableRows) || occupied(tableRowsBn)) return "Clear the other selected cells in both languages before merging to keep their text safe.";
      setTableMerges((current) => [...current, region]);
      return null;
    };
    const gridProps = { merges: tableMerges, onMerge: mergeCells, onUnmerge: (region: TableMergeRegion) => setTableMerges((current) => current.filter((item) => item !== region && !(item.startRow === region.startRow && item.startCol === region.startCol && item.rowSpan === region.rowSpan && item.colSpan === region.colSpan))) };
    return <div className="grid gap-4">
      <BilingualFieldEditor label="Build your table" english={<><label className="block text-sm font-semibold">Caption <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="caption" defaultValue={asString(data.caption)} placeholder="e.g. Regular and irregular verbs" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><ModernTableGrid headers={tableHeaders} rows={tableRows} setHeaders={setTableHeaders} setRows={setTableRows} onAddRow={addRow} onRemoveRow={removeRow} onAddColumn={addColumn} onRemoveColumn={removeColumn} {...gridProps} /></>} bengali={<><label className="block text-sm font-semibold">বাংলা ক্যাপশন <span className="font-normal text-[var(--br-text-muted)]">(ঐচ্ছিক)</span><input name="caption_bn" lang="bn" defaultValue={asString(data.caption_bn)} placeholder="যেমন: নিয়মিত ও অনিয়মিত ক্রিয়া" className="mt-1 h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm outline-none transition focus:border-[var(--br-brand)] focus:ring-1 focus:ring-[var(--br-brand)]/25" /></label><ModernTableGrid headers={tableHeadersBn} rows={tableRowsBn} setHeaders={setTableHeadersBn} setRows={setTableRowsBn} onAddRow={addRow} onRemoveRow={removeRow} onAddColumn={addColumn} onRemoveColumn={removeColumn} {...gridProps} bengali /></>} />
      <details className="group rounded-2xl border border-[var(--br-border)] bg-[var(--br-surface)]"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-bold text-[var(--br-dark-card)] marker:hidden"><span>Display options</span><ChevronRight size={16} className="transition group-open:rotate-90" /></summary><div className="grid gap-3 border-t border-[var(--br-border)] p-4"><label className="flex items-start gap-2 text-sm"><input type="checkbox" name="reveal_hidden" defaultChecked={data.reveal_hidden === true} className="mt-0.5 size-4 rounded border-[var(--br-border)] accent-[var(--br-brand)]" /><span><span className="font-semibold">Hide table until revealed</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Learners will see a reveal button first.</span></span></label><div><p className="mb-1.5 text-sm font-semibold">Mobile layout</p><div className="inline-flex rounded-xl border border-[var(--br-border)] bg-[var(--br-surface-muted)] p-1" role="group" aria-label="Mobile table layout"><button type="button" aria-pressed={tableMobileLayout === "stacked"} onClick={() => setTableMobileLayout("stacked")} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${tableMobileLayout === "stacked" ? "bg-white text-[var(--br-brand)] shadow-sm" : "text-[var(--br-text-muted)] hover:text-[var(--br-brand)]"}`}>Stacked cards</button><button type="button" aria-pressed={tableMobileLayout === "horizontal"} onClick={() => setTableMobileLayout("horizontal")} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${tableMobileLayout === "horizontal" ? "bg-white text-[var(--br-brand)] shadow-sm" : "text-[var(--br-text-muted)] hover:text-[var(--br-brand)]"}`}>Horizontal table</button></div></div><p className="text-xs text-[var(--br-text-muted)]">Column colors are applied automatically in the learner view.</p></div></details>
      <input type="hidden" name="table_data" value={JSON.stringify({ headers: tableHeaders, rows: tableRows })} />
      <input type="hidden" name="headers_bn_json" value={JSON.stringify(tableHeadersBn)} />
      <input type="hidden" name="rows_bn_json" value={JSON.stringify(tableRowsBn)} />
      <input type="hidden" name="table_merges" value={JSON.stringify(tableMerges)} />
      <input type="hidden" name="mobile_layout" value={tableMobileLayout} /><input type="hidden" name="header_fill" value={tableHeaderFill} />
    </div>;
  }
  return <p className="text-sm text-[var(--br-text-muted)]">No fields for {blockType}.</p>;
}

type AnnotationMarkerDraft = { id: string; x: number; y: number; label: string; detail: string; example: string; audioUrl: string };

function ReadingSentencePairEditor({ passage, translation, mode, pairs, onModeChange, onTranslationChange, onPairsChange }: {
  passage: string;
  translation: string;
  mode: ReadingPairingMode;
  pairs: ReadingSentencePair[];
  onModeChange: (value: ReadingPairingMode) => void;
  onTranslationChange: (value: string) => void;
  onPairsChange: (value: ReadingSentencePair[]) => void;
}) {
  const [showPairs, setShowPairs] = useState(pairs.length > 0);
  const [alignmentError, setAlignmentError] = useState<string | null>(null);
  function align() {
    const nextPairs = buildReadingPairs(passage, translation, mode);
    if (!nextPairs) {
      setAlignmentError(`Line pairing needs the same number of non-empty lines on both sides. Original: ${readingUnits(passage, mode).length}; translation: ${readingUnits(translation, mode).length}.`);
      return;
    }
    setAlignmentError(null);
    onPairsChange(nextPairs);
    setShowPairs(true);
  }
  function update(index: number, key: "original" | "translation", value: string) {
    onPairsChange(pairs.map((pair, pairIndex) => pairIndex === index ? { ...pair, [key]: value } : pair));
  }
  function addPair() {
    const baseId = `sentence-${pairs.length + 1}`;
    let id = baseId;
    let suffix = 1;
    while (pairs.some((pair) => pair.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    onPairsChange([...pairs, { id, original: "", translation: "" }]);
    setShowPairs(true);
  }
  function removePair(index: number) {
    onPairsChange(pairs.filter((_, pairIndex) => pairIndex !== index));
    setAlignmentError(null);
    setShowPairs(true);
  }
  function joinNext(index: number) {
    if (!pairs[index + 1]) return;
    const current = pairs[index];
    const next = pairs[index + 1];
    onPairsChange(pairs.filter((_, pairIndex) => pairIndex !== index + 1).map((pair, pairIndex) => pairIndex === index ? { ...pair, original: `${current.original} ${next.original}`.trim(), translation: `${current.translation} ${next.translation}`.trim() } : pair));
  }
  return (
    <section className="rounded-xl border border-[var(--br-info)]/25 bg-[var(--br-info)]/5 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-black text-[var(--br-brand)]">Synchronized translation</p><p className="mt-1 text-xs leading-5 text-[var(--br-text-muted)]">Choose how the original and Bengali text should pair.</p></div><button type="button" onClick={align} disabled={!passage.trim() || !translation.trim()} className="rounded-lg bg-[var(--br-brand)] px-3 py-2 text-xs font-bold text-on-dark disabled:cursor-not-allowed disabled:opacity-45">{pairs.length ? "Rebuild pairs" : "Create pairs"}</button></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2"><label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${mode === "sentence" ? "border-[var(--br-brand)] bg-[var(--br-brand)]/10" : "border-[var(--br-border)] bg-surface"}`}><input type="radio" name="reading_pairing_mode_ui" checked={mode === "sentence"} onChange={() => { onModeChange("sentence"); setAlignmentError(null); }} className="mt-0.5" /><span><span className="font-bold">Sentence by sentence</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Pairs at sentence-ending punctuation.</span></span></label><label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${mode === "line" ? "border-[var(--br-action)] bg-[var(--br-action)]/10" : "border-[var(--br-border)] bg-surface"}`}><input type="radio" name="reading_pairing_mode_ui" checked={mode === "line"} onChange={() => { onModeChange("line"); setAlignmentError(null); }} className="mt-0.5" /><span><span className="font-bold">Line by line</span><span className="mt-0.5 block text-xs text-[var(--br-text-muted)]">Best for poems; every non-empty line must match.</span></span></label></div>
      <label className="mt-3 block text-sm">Full Bengali translation<textarea rows={5} value={translation} onChange={(event) => { onTranslationChange(event.target.value); setShowPairs(false); }} placeholder="Paste the complete Bengali translation here…" className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2" /></label>
      {alignmentError ? <p role="alert" className="mt-2 rounded-lg border border-coral/25 bg-coral/10 px-3 py-2 text-xs font-semibold leading-5 text-coral">{alignmentError}</p> : null}
      {pairs.length || showPairs ? <div className="mt-4"><div className="mb-2 flex items-center justify-between gap-2"><p className="text-xs font-black uppercase tracking-wide text-[var(--br-text-muted)]">Review alignment</p><button type="button" onClick={() => setShowPairs((current) => !current)} className="text-xs font-bold text-[var(--br-brand)]">{showPairs ? "Hide review" : "Show review"}</button></div>{showPairs ? <div className="grid gap-2">{pairs.map((pair, index) => <div key={pair.id} className="rounded-lg border border-[var(--br-border)] bg-surface p-3"><div className="mb-2 flex items-center justify-between gap-2"><span className="rounded-full bg-[var(--br-brand)]/10 px-2 py-0.5 text-[10px] font-black text-[var(--br-brand)]">Sentence {index + 1}</span><div className="flex items-center gap-2">{pairs[index + 1] ? <button type="button" onClick={() => joinNext(index)} className="text-[11px] font-bold text-[var(--br-text-muted)] hover:text-[var(--br-brand)]">Join with next</button> : null}<button type="button" onClick={() => removePair(index)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[var(--br-text-muted)] transition hover:bg-coral/10 hover:text-coral focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral" title={`Delete sentence ${index + 1}`} aria-label={`Delete sentence ${index + 1}`}><Trash2 size={13} /><span>Delete</span></button></div></div><div className="grid gap-2 md:grid-cols-2"><label className="text-xs font-semibold text-[var(--br-text-muted)]">Original<textarea rows={2} value={pair.original} onChange={(event) => update(index, "original", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-2.5 py-2 text-sm text-[var(--br-dark-card)]" /></label><label className="text-xs font-semibold text-[var(--br-text-muted)]">Bengali translation<textarea rows={2} value={pair.translation} onChange={(event) => update(index, "translation", event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-2.5 py-2 text-sm text-[var(--br-dark-card)]" /></label></div></div>)}{pairs.length === 0 ? <p className="rounded-lg border border-dashed border-[var(--br-border)] px-3 py-4 text-center text-xs text-[var(--br-text-muted)]">All sentence pairs removed. Add a pair or rebuild alignment.</p> : null}<button type="button" onClick={addPair} className="w-fit rounded-md border border-[var(--br-brand)]/30 px-3 py-1.5 text-xs font-bold text-[var(--br-brand)] hover:bg-[var(--br-brand)]/10">+ Add sentence pair</button></div> : null}</div> : null}
    </section>
  );
}

function ImageAnnotationFields({
  data, imagePath, setImagePath, markers, setMarkers, markerSize, setMarkerSize, lessonId
}: {
  data: Record<string, unknown>;
  imagePath: string;
  setImagePath: (value: string) => void;
  markers: AnnotationMarkerDraft[];
  setMarkers: React.Dispatch<React.SetStateAction<AnnotationMarkerDraft[]>>;
  markerSize: number;
  setMarkerSize: (value: number) => void;
  lessonId: string;
}) {
  const placementRef = useRef<HTMLDivElement>(null);
  const update = (id: string, key: keyof AnnotationMarkerDraft, value: string | number) => {
    setMarkers((current) => current.map((marker) => marker.id === id ? { ...marker, [key]: value } : marker));
  };
  const dragMarker = (event: React.PointerEvent<HTMLSpanElement>, markerId: string) => {
    event.preventDefault();
    event.stopPropagation();
    const move = (moveEvent: PointerEvent) => {
      const image = placementRef.current?.querySelector("img");
      if (!image) return;
      const rect = image.getBoundingClientRect();
      update(markerId, "x", Math.round(Math.min(100, Math.max(0, ((moveEvent.clientX - rect.left) / rect.width) * 100)) * 10) / 10);
      update(markerId, "y", Math.round(Math.min(100, Math.max(0, ((moveEvent.clientY - rect.top) / rect.height) * 100)) * 10) / 10);
    };
    const stop = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
  };
  return (
    <div className="grid gap-4">
      <div>
        <p className="text-sm font-semibold text-ink">Annotated image</p>
        <p className="mt-1 text-xs leading-5 text-[var(--br-text-muted)]">Place markers by percentage, so they remain aligned on every screen size. X is left-to-right and Y is top-to-bottom.</p>
      </div>
      <label className="text-sm">Image URL<input name="path" value={imagePath} onChange={(event) => setImagePath(event.target.value)} placeholder="https://... or upload below" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <BlockMediaUploader type="image" lessonId={lessonId} currentSrc={imagePath} onUploaded={setImagePath} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Title <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="title" defaultValue={asString(data.title)} placeholder="Explore the image" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
        <label className="text-sm">Instruction <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="instruction" defaultValue={asString(data.instruction)} placeholder="Tap a marker to learn more" className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      </div>
      <label className="text-sm">Alt text <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input name="alt" defaultValue={asString(data.alt)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <div className="rounded-xl border border-[var(--br-border)] bg-surface-muted p-3">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-sm font-semibold text-ink">Image markers</p><p className="text-xs text-[var(--br-text-muted)]">Add one marker for each important area.</p></div>
          <button type="button" onClick={() => setMarkers((current) => [...current, { id: `marker-${Date.now()}`, x: 50, y: 50, label: "", detail: "", example: "", audioUrl: "" }])} className="inline-flex items-center gap-1 rounded-md bg-[var(--br-dark-card)] px-3 py-2 text-xs font-bold text-white"><Plus size={13} /> Add marker</button>
        </div>
        {imagePath ? (
          <div className="relative mt-3 overflow-hidden rounded-lg border border-[var(--br-border)] bg-surface">
            <img src={imagePath} alt="Annotation placement preview" className="block h-auto w-full cursor-crosshair" onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const x = Math.round(((event.clientX - rect.left) / rect.width) * 1000) / 10;
            const y = Math.round(((event.clientY - rect.top) / rect.height) * 1000) / 10;
            setMarkers((current) => [...current, { id: `marker-${Date.now()}`, x, y, label: "", detail: "", example: "", audioUrl: "" }]);
            }} />
            {markers.map((marker, index) => <span key={marker.id} role="button" tabIndex={0} aria-label={`Drag marker ${index + 1}`} onPointerDown={(event) => dragMarker(event, marker.id)} className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none place-items-center rounded-full border-2 border-[var(--br-info)] bg-white text-xs font-bold text-[var(--br-info)] shadow active:cursor-grabbing" style={{ left: `${marker.x}%`, top: `${marker.y}%` }}>{index + 1}</span>)}
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-[11px] font-semibold text-white">Click the image to place a marker</span>
          </div>
        ) : null}
        <label className="mt-3 block text-sm">Marker size <span className="font-normal text-[var(--br-text-muted)]">({markerSize}px)</span><input name="marker_size" type="range" min="20" max="64" step="1" value={markerSize} onChange={(event) => setMarkerSize(Number(event.target.value))} className="mt-2 w-full accent-[var(--br-action)]" /></label>
        <div className="mt-3 grid gap-3">
          {markers.map((marker, index) => (
            <div key={marker.id} className="rounded-lg border border-[var(--br-border)] bg-surface p-3">
              <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Marker {index + 1}</p><button type="button" onClick={() => setMarkers((current) => current.filter((item) => item.id !== marker.id))} className="text-xs font-semibold text-coral">Remove</button></div>
              <div className="grid gap-2 sm:grid-cols-[90px_90px_1fr]">
                <label className="text-xs">X %<input type="number" min="0" max="100" step="0.1" value={marker.x} onChange={(event) => update(marker.id, "x", Number(event.target.value))} className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
                <label className="text-xs">Y %<input type="number" min="0" max="100" step="0.1" value={marker.y} onChange={(event) => update(marker.id, "y", Number(event.target.value))} className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
                <label className="text-xs">Label<input value={marker.label} onChange={(event) => update(marker.id, "label", event.target.value)} placeholder="e.g. The window" className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
              </div>
              <label className="mt-2 block text-xs">Information<textarea value={marker.detail} onChange={(event) => update(marker.id, "detail", event.target.value)} rows={2} placeholder="What should the learner discover?" className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
              <label className="mt-2 block text-xs">Example <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input value={marker.example} onChange={(event) => update(marker.id, "example", event.target.value)} placeholder="An example sentence" className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
              <label className="mt-2 block text-xs">Audio URL <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input value={marker.audioUrl} onChange={(event) => update(marker.id, "audioUrl", event.target.value)} placeholder="https://..." className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-2 text-sm" /></label>
              <MediaRecorderInput type="audio" lessonId={lessonId} value={marker.audioUrl} onChange={(url) => update(marker.id, "audioUrl", url)} label="Audio clips" />
            </div>
          ))}
          {!markers.length ? <p className="rounded-lg border border-dashed border-[var(--br-border)] p-4 text-center text-xs text-[var(--br-text-muted)]">No markers yet. Add one to begin.</p> : null}
        </div>
      </div>
      <input type="hidden" name="markers" value={JSON.stringify(markers.map((marker) => ({ id: marker.id, x: marker.x, y: marker.y, label: marker.label, detail: marker.detail, example: marker.example, audio_url: marker.audioUrl })))} />
    </div>
  );
}
