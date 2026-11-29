"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { Fragment, type TouchEvent } from "react";
import { ArrowLeft, ArrowRight, Award, BookOpenText, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Languages, List, MoreVertical, Music2, NotebookPen, Pause, Play, RotateCcw, Sparkles, Timer, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { LessonActivityPanel, lessonActivityTotalPoints, lessonActivityScore } from "@/components/LessonActivityPanel";
import { LessonContentTabs } from "@/components/LessonContentTabs";
import { FullscreenImageSessionProvider, LessonBlockPreview } from "@/components/LessonBlockPreview";
import { liveJson, notifyLiveRoom, useLiveRefresh } from "@/lib/liveSync";
import { LiveTeacherToolbar } from "@/components/LiveTeacherToolbar";
import type { Json } from "@/types/database.types";
import { playNarrationTranslation } from "@/components/GeminiLiveTranslation";
import { NarrationFullScript, NarrationGlossaryPanel, NarrationGlossaryWord, NarrationReadPreview, PinnedNarrationReadPreview, narrationGlossary, parseNarrationWordTimings, type NarrationGlossaryEntry, type NarrationWordTiming } from "@/components/NarrationStudyAssist";
import { normalizeDisplayScore } from "@/lib/assessmentContract";
import { resolveLessonPlayerSteps, supportsAutoplay, type LessonPhaseItem, type LessonTemplate, type PracticeLearnLink } from "@/lib/lessonTemplates";
import { lessonActivityDefinition } from "@/lib/lessonActivityCatalog";

type FullscreenNarrationControls = { toggle: () => void; skip: (seconds: number) => void; setSpeed: (speed: number) => void };

type Lesson = { id: string; title: string; topic: string | null; level: string | null; timer_minutes?: number | null; lesson_template?: LessonTemplate; autoplay_enabled?: boolean; autoplay_mode?: "FIXED_DURATION" | "NARRATION_DURATION"; autoplay_duration_seconds?: number };
type Slide = {
  id: string; slide_number: number; title: string; section_label: string | null;
  content_order?: "LEARN_FIRST" | "PRACTICE_FIRST" | null;
  require_practice_before_learn?: boolean | null;
  player_phase?: "LEARN" | "PRACTICE";
  phase_item_id?: string;
};
type Block = { id: string; slide_id: string; position: number; block_type: string; content: Json };
type Activity = { id: string; slide_id: string | null; slide_number: number; activity_type: string; activity_data: Json | null };
type Progress = { current_slide_number: number; current_phase_item_id?: string | null; completed: boolean } | null;
type ActivityAttempt = { id?: string; lesson_slide_activity_id: string | null; score: number; total: number; answers: Json | null; completed_at: string; status?: string | null; grading_source?: string | null };
type InstantClassMode = {
  api: string;
  notesKey: string;
  creator: boolean;
  paused: boolean;
  selection: { kind: "lesson" | "quiz"; id: string; index: number; reveal: boolean; tab?: "learn" | "practice"; activityId?: string };
  onSelect: (selection: InstantClassMode["selection"]) => Promise<void>;
  responses: Array<{ activity_id: string; answers: Json }>;
};
type LiveSessionMode = { sessionId: string; role: "TEACHER" | "STUDENT"; initialSlideNumber: number; navigationLocked: boolean };

function practiceActivityTitle(activity: Activity | null) {
  if (!activity) return null;
  if (activity.activity_type === "READ_ALOUD") return "Read Aloud";
  if (activity.activity_type === "IPA_LISTEN_BUILD") return "Practice IPA Symbols";
  const data = activity.activity_data && typeof activity.activity_data === "object" && !Array.isArray(activity.activity_data)
    ? activity.activity_data as Record<string, unknown>
    : {};
  const title = typeof data.title === "string" ? data.title.trim() : "";
  return title || lessonActivityDefinition(activity.activity_type)?.label || activity.activity_type.replaceAll("_", " ");
}

function activityQuestionCount(activity: Activity) {
  const data = activity.activity_data && typeof activity.activity_data === "object" && !Array.isArray(activity.activity_data)
    ? activity.activity_data as Record<string, unknown>
    : {};
  for (const key of ["questions", "items", "statements", "pairs"]) {
    if (Array.isArray(data[key]) && data[key].length) return data[key].length;
  }
  for (const key of ["a_items", "left", "column_a"]) {
    if (Array.isArray(data[key]) && data[key].length) return data[key].length;
  }
  return lessonActivityTotalPoints({ id: activity.id, activity_type: activity.activity_type, activity_data: activity.activity_data }) > 0 ? 1 : 0;
}

function LessonCompletionModal({ lessonTitle, score, total, activitiesAttempted, totalQuestions, grade, onClose, onRetake }: {
  lessonTitle: string; score: number; total: number; activitiesAttempted: number; totalQuestions: number; grade: string; onClose: () => void; onRetake: () => void;
}) {
  const encouragement = total === 0 ? "You reached the end. Keep showing up and the learning compounds." : score / total >= .85 ? "Excellent work. You showed strong control across this lesson." : score / total >= .6 ? "Solid progress. A quick review will make the key ideas stick." : "You finished the lesson. Review the practice once more and you will feel the difference.";
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-[var(--br-dark-card)]/55 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Lesson complete">
    <div className="relative w-full max-w-md overflow-hidden rounded-[28px] border border-white/50 bg-surface p-6 text-center shadow-[var(--br-shadow)] sm:p-8">
      <div className="absolute -right-12 -top-16 size-44 rounded-full bg-[var(--br-chart-primary)]/10" /><div className="absolute -left-12 bottom-0 size-36 rounded-full bg-[var(--br-achievement)]/10" />
      <button type="button" onClick={onClose} className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]" aria-label="Close completion details"><X size={16}/></button>
      <div className="relative mx-auto grid size-16 place-items-center rounded-[22px] bg-gradient-to-br from-[var(--br-chart-primary)] to-[var(--br-brand-strong)] text-on-dark shadow-[var(--br-shadow)]"><Award size={31}/><Sparkles className="absolute -right-3 -top-2 size-4 text-[var(--br-achievement)]"/></div>
      <p className="relative mt-5 text-[11px] font-extrabold tracking-[.16em] text-[var(--br-chart-primary)]">LESSON COMPLETE</p>
      <h2 className="relative mt-2 text-2xl font-extrabold tracking-tight text-[var(--br-dark-card)]">Nicely done!</h2>
      <p className="relative mt-2 text-sm font-semibold text-[var(--br-text-muted)]">{lessonTitle}</p>
      <div className="relative mt-6 grid grid-cols-3 gap-2 rounded-[20px] bg-[var(--br-canvas-elevated)] p-3 text-left">
        <div><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Score</p><p className="mt-1 text-lg font-extrabold text-[var(--br-dark-card)]">{score}/{total || 0}</p></div>
        <div className="border-x border-[var(--br-border)] px-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Activities</p><p className="mt-1 text-lg font-extrabold text-[var(--br-dark-card)]">{activitiesAttempted}</p></div>
        <div className="pl-1"><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Questions</p><p className="mt-1 text-lg font-extrabold text-[var(--br-dark-card)]">{totalQuestions}</p></div>
      </div>
      <p className="relative mt-4 rounded-xl bg-[color-mix(in_srgb,var(--br-success)_12%,var(--br-surface))] px-4 py-3 text-sm font-semibold text-[var(--br-success)]">{grade} · {encouragement}</p>
      <div className="relative mt-5 flex gap-3"><button type="button" onClick={onClose} className="flex-1 rounded-xl border border-[var(--br-border)] px-4 py-3 text-sm font-extrabold text-[var(--br-brand)] hover:bg-[var(--br-canvas-elevated)]">Review</button><button type="button" onClick={onRetake} className="flex-1 rounded-xl bg-[var(--br-action)] px-4 py-3 text-sm font-extrabold text-on-dark shadow-[var(--br-shadow)] hover:bg-[var(--br-action)]">Retake</button></div>
    </div>
  </div>;
}

type GateRailSlide = { title: string; player_phase?: "LEARN" | "PRACTICE" };

function PhaseGateMarker({ phase, onClick, compact = false }: { phase: "LEARN" | "PRACTICE"; onClick?: () => void; compact?: boolean }) {
  const label = phase === "LEARN" ? "L" : "P";
  const title = phase === "LEARN" ? "Open Start Learning" : "Open Start Practicing";
  const color = phase === "LEARN" ? "bg-[var(--br-chart-primary)]" : "bg-[var(--br-chart-secondary)]";
  const className = `grid shrink-0 place-items-center rounded-full ${color} font-black text-on-dark ${compact ? "size-8 text-[11px] shadow-sm" : "size-7 text-[10px]"}`;
  return onClick
    ? <button type="button" onClick={onClick} aria-label={title} title={title} className={`${className} transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--br-brand)]`}>{label}</button>
    : <span aria-label={title} title={title} className={className}>{label}</span>;
}

export function SystemLessonGate({ title, phase, buttonLabel, imageUrl, slides, backHref, showPhaseIndicator = true, autoplayAvailable = false, autoplayPaused = false, unlockedPhases = [], onToggleAutoplay, onSelectGate, onSelectSlide, onStart }: {
  title: string; phase: "START" | "PRACTICE"; buttonLabel: string; imageUrl?: string | null; slides: GateRailSlide[];
  backHref?: string | null; showPhaseIndicator?: boolean;
  autoplayAvailable?: boolean; autoplayPaused?: boolean; unlockedPhases?: Array<"LEARN" | "PRACTICE">; onToggleAutoplay?: () => void;
  onSelectGate?: (phase: "LEARN" | "PRACTICE") => void; onSelectSlide?: (index: number) => void; onStart: () => void;
}) {
  const mobileGateRailRef = useRef<HTMLDivElement>(null);
  const practiceStart = slides.findIndex((item) => item.player_phase === "PRACTICE");
  const learnStart = slides.findIndex((item) => item.player_phase === "LEARN");
  const showLearnMarker = showPhaseIndicator && (learnStart >= 0 || (slides[0]?.player_phase !== "PRACTICE" && slides.length > 0));
  const showPracticeMarker = showPhaseIndicator && practiceStart >= 0;
  const practiceOnlyStart = phase === "START" && buttonLabel === "Start Practicing";
  const pinnedGatePhase = showPhaseIndicator ? phase === "PRACTICE" || practiceOnlyStart ? "PRACTICE" : "LEARN" : null;
  useLayoutEffect(() => {
    if (pinnedGatePhase !== "PRACTICE") return;
    const targetIndex = practiceStart >= 0 ? practiceStart : 0;
    const mobileRail = mobileGateRailRef.current;
    const mobileSlide = mobileRail?.querySelector<HTMLElement>(`[data-gate-slide-index="${targetIndex}"]`);
    if (mobileRail && mobileSlide) {
      const railRect = mobileRail.getBoundingClientRect();
      const slideRect = mobileSlide.getBoundingClientRect();
      mobileRail.scrollTo({ left: mobileRail.scrollLeft + slideRect.left - railRect.left, behavior: "auto" });
    }
  }, [phase, pinnedGatePhase, practiceStart]);
  const rail = <>
    {slides.map((item, index) => <div key={`${item.title}-${index}`} className="flex shrink-0 items-center gap-1">
      {showLearnMarker && pinnedGatePhase !== "LEARN" && index === (learnStart >= 0 ? learnStart : 0) ? <PhaseGateMarker phase="LEARN" onClick={() => onSelectGate?.("LEARN")} compact /> : null}
      {showPracticeMarker && pinnedGatePhase !== "PRACTICE" && index === practiceStart ? <PhaseGateMarker phase="PRACTICE" onClick={() => onSelectGate?.("PRACTICE")} compact /> : null}
      <button type="button" data-gate-slide-index={index} disabled={!onSelectSlide || !unlockedPhases.includes(item.player_phase ?? (practiceOnlyStart ? "PRACTICE" : "LEARN"))} onClick={() => onSelectSlide?.(index)} aria-label={`Slide ${index + 1}: ${item.title}`} className={`grid size-8 shrink-0 place-items-center rounded-full border bg-[var(--br-canvas-elevated)] text-[11px] font-extrabold text-[var(--br-text-muted)] ${item.player_phase === "PRACTICE" ? "border-[var(--br-chart-secondary)]" : item.player_phase === "LEARN" ? "border-[var(--br-chart-primary)]" : "border-[var(--br-surface-strong)]"} ${unlockedPhases.includes(item.player_phase ?? (practiceOnlyStart ? "PRACTICE" : "LEARN")) ? "" : "opacity-60"}`}>{index + 1}</button>
    </div>)}
  </>;
  const autoButton = autoplayAvailable ? <button type="button" onClick={onToggleAutoplay} className="flex min-h-10 w-10 shrink-0 flex-col items-center justify-center rounded-2xl border border-[var(--br-surface-strong)] bg-surface text-[var(--br-chart-primary)] shadow-[var(--br-shadow)] transition hover:bg-[var(--br-canvas-elevated)]" aria-pressed={!autoplayPaused} aria-label={autoplayPaused ? "Enable autoplay after starting" : "Disable autoplay after starting"} title={autoplayPaused ? "Enable autoplay after starting" : "Disable autoplay after starting"}><Timer size={14} /><span className="mt-0.5 text-[7px] font-black uppercase leading-none tracking-wide">{autoplayPaused ? "Paused" : "Auto"}</span></button> : null;
  const slideMap = <div ref={mobileGateRailRef} className="flex min-w-0 items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ touchAction: "pan-x pan-y" }}>{rail}</div>;

  return <main className="mx-auto max-w-7xl overflow-x-hidden px-1 py-3 sm:px-4 sm:py-5 min-[1180px]:px-0">
    <div className="grid min-w-0 grid-cols-1">
      <section className="min-w-0 rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-2 shadow-[var(--br-shadow)] sm:p-3">
        <header className="mb-2 min-h-[96px] rounded-[19px] bg-[var(--br-dark-card)] px-4 py-3 text-white sm:mb-3 sm:min-h-[88px] sm:rounded-[21px] sm:px-5">
          <div className="flex min-h-0 min-w-0 flex-col justify-center gap-1.5 lg:min-h-[84px] lg:flex-row lg:items-center lg:justify-start lg:gap-3">
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              {backHref ? <Link href={backHref} aria-label="Back to courses" title="Back to courses" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-[12px] font-extrabold text-white transition hover:text-white/80"><ArrowLeft size={15} />Course</Link> : null}
              {backHref ? <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/55" /> : null}
              <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-white/75">{phase === "PRACTICE" || practiceOnlyStart ? "Start Practicing Here" : "Start Learning Here"}</p>
            </div>
            <div className="hidden min-w-0 items-center gap-3 lg:flex">
              {backHref ? <Link href={backHref} aria-label="Back to courses" title="Back to courses" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-extrabold text-[var(--br-dark-card)] shadow-sm transition hover:bg-white/90"><ArrowLeft size={15} />Course</Link> : null}
              {backHref ? <span aria-hidden="true" className="h-12 w-px shrink-0 bg-white/55" /> : null}
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/75">{phase === "PRACTICE" || practiceOnlyStart ? "Start Practicing Here" : "Start Learning Here"}</p>
                <h1 className="mt-1 line-clamp-2 text-[20px] font-extrabold leading-tight sm:text-[22px]">{title}</h1>
              </div>
            </div>
            <h1 className="min-w-0 line-clamp-2 text-[20px] font-extrabold leading-tight sm:text-[22px] lg:hidden">{title}</h1>
          </div>
        </header>
        <div className="mb-4 flex w-full items-center gap-1 rounded-[16px] border border-[var(--br-surface-strong)] bg-white p-1 shadow-[var(--br-shadow)]">{autoButton}<button type="button" onClick={() => mobileGateRailRef.current?.scrollBy({ left: -180, behavior: "smooth" })} aria-label="Scroll to earlier slides" className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"><ChevronLeft size={15} /></button>{pinnedGatePhase ? <div className="grid size-8 shrink-0 place-items-center rounded-full bg-white"><PhaseGateMarker phase={pinnedGatePhase} onClick={() => onSelectGate?.(pinnedGatePhase)} compact /></div> : null}{slideMap}<button type="button" onClick={() => mobileGateRailRef.current?.scrollBy({ left: 180, behavior: "smooth" })} aria-label="Scroll to later slides" className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"><ChevronRight size={15} /></button></div>
        <div className="grid place-items-center px-1 pb-1 sm:px-2 sm:pb-2">
          <div className="relative grid aspect-[9/16] w-full max-w-[360px] place-items-center overflow-hidden rounded-[18px] border border-[var(--br-surface-strong)] bg-[radial-gradient(ellipse_at_20%_15%,var(--br-brand-soft),transparent_55%),linear-gradient(145deg,var(--br-canvas-elevated),var(--br-surface))] p-5 shadow-inner sm:aspect-video sm:max-w-none sm:p-8">
            {imageUrl ? <>
              {/* eslint-disable-next-line @next/next/no-img-element -- Course images may use creator-provided hosts. */}
              <img src={imageUrl} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover" />
              <div aria-hidden="true" className="absolute inset-0 bg-black/30" />
            </> : null}
            <div aria-hidden="true" className="absolute inset-3 rounded-[14px] border border-white/75 sm:inset-4" />
            <button type="button" onClick={onStart} className="relative z-10 flex flex-col items-center gap-2.5 rounded-2xl p-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-white/70">
              <span className="grid size-16 place-items-center rounded-[20px] bg-[var(--br-action)] text-on-dark shadow-xl transition hover:scale-105 sm:size-[72px]"><Play size={29} fill="currentColor" strokeWidth={1.5} className="ml-1" /></span>
              <span className="rounded-lg bg-white px-5 py-2.5 text-sm font-black text-[var(--br-brand)] shadow-lg">{buttonLabel}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </main>;
}

function youtubeVideoId(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return parsed.pathname.split("/").filter(Boolean)[0] ?? null;
    if (!parsed.hostname.includes("youtube.com")) return null;
    if (parsed.pathname.startsWith("/shorts/") || parsed.pathname.startsWith("/embed/")) return parsed.pathname.split("/")[2] ?? null;
    return parsed.searchParams.get("v");
  } catch { return null; }
}

function NarrationPill({ src, lessonId, slideId, sourceType = "RECORDED", translationEnabled = false, narrationLanguage = "en", wordTimings = [], onProgressChange, onPreciseTimeChange, onEnded, onPlayingChange, onSpeedChange, onFullscreenControlsReady, autoplayControlled = false }: { src: string; lessonId: string; slideId: string; sourceType?: "RECORDED" | "UPLOADED" | "LINK"; translationEnabled?: boolean; narrationLanguage?: "en" | "bn"; wordTimings?: NarrationWordTiming[]; onProgressChange?: (state: { currentTime: number; duration: number }) => void; onPreciseTimeChange?: (currentTime: number) => void; onEnded?: () => void; onPlayingChange?: (playing: boolean) => void; onSpeedChange?: (speed: number) => void; onFullscreenControlsReady?: (controls: FullscreenNarrationControls | null) => void; autoplayControlled?: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const youtubeRef = useRef<HTMLIFrameElement>(null);
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const speedMenuPortalRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [speedMenuPosition, setSpeedMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [originalFinished, setOriginalFinished] = useState(false);
  const [translationState, setTranslationState] = useState<"idle" | "loading" | "playing" | "done" | "error">("idle");
  const [translationError, setTranslationError] = useState<string | null>(null);
  const fullscreenActionRef = useRef<FullscreenNarrationControls>({ toggle: () => {}, skip: () => {}, setSpeed: () => {} });
  const preciseTimeCallbackRef = useRef(onPreciseTimeChange);
  const wordTimingsRef = useRef(wordTimings);
  const videoId = useMemo(() => sourceType === "LINK" ? youtubeVideoId(src) : null, [sourceType, src]);
  const isYouTubeAudio = Boolean(videoId);

  useLayoutEffect(() => {
    if (!speedMenuOpen) { setSpeedMenuPosition(null); return; }
    const placeMenu = () => {
      const button = speedButtonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const menuWidth = 104;
      const menuHeight = 148;
      setSpeedMenuPosition({
        left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
        top: Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - menuHeight - 8)),
      });
    };
    placeMenu();
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", placeMenu, true);
    return () => {
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", placeMenu, true);
    };
  }, [speedMenuOpen]);

  useEffect(() => { preciseTimeCallbackRef.current = onPreciseTimeChange; }, [onPreciseTimeChange]);
  useEffect(() => { wordTimingsRef.current = wordTimings; }, [wordTimings]);

  // Audio `timeupdate` is intentionally kept for the visible player controls.
  // Sample the media clock per animation frame and notify the lesson only when
  // the active word changes, so short words do not get skipped without making
  // the whole player rerender at display refresh rate.
  useEffect(() => {
    if (!playing || isYouTubeAudio || wordTimings.length === 0) return;
    let frame = 0;
    let lastActiveWord = -2;
    const tick = () => {
      const current = audioRef.current?.currentTime;
      if (typeof current === "number") {
        const words = wordTimingsRef.current;
        let low = 0;
        let high = words.length - 1;
        let activeWord = -1;
        while (low <= high) {
          const middle = (low + high) >> 1;
          const timing = words[middle];
          if (current < timing.start) high = middle - 1;
          else if (current > timing.end) low = middle + 1;
          else { activeWord = middle; break; }
        }
        if (activeWord !== lastActiveWord) {
          lastActiveWord = activeWord;
          preciseTimeCallbackRef.current?.(current);
        }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, isYouTubeAudio, wordTimings.length]);

  // Autoplay on mount
  useEffect(() => {
    setAudioError(null);
    if (isYouTubeAudio) {
      setPlaying(false);
      onPlayingChange?.(false);
      setCurrentTime(0);
      setDuration(0);
      setAutoplayBlocked(false);
      setOriginalFinished(false);
      setTranslationState("idle");
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 1;
    audio.playbackRate = 1;
    setSpeed(1);
    setOriginalFinished(false);
    setTranslationState("idle");
    setPlaying(false);
    onPlayingChange?.(false);
    const attempt = audio.play();
    if (attempt !== undefined) {
      attempt
        .then(() => { setPlaying(true); onPlayingChange?.(true); setAutoplayBlocked(false); })
        .catch(() => setAutoplayBlocked(true));
    }
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [src, isYouTubeAudio]);

  useEffect(() => {
    if (!autoplayControlled || !isYouTubeAudio) return;
    sendYouTube("setVolume");
    sendYouTube("playVideo");
  // YouTube narration is started when autoplay is enabled; slide autoplay
  // pause only stops slide advancement and never controls narration playback.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplayControlled, isYouTubeAudio]);

  function sendYouTube(command: "playVideo" | "pauseVideo" | "seekTo" | "setVolume" | "setPlaybackRate", value?: number) {
    const args = command === "seekTo" ? [Math.max(0, value ?? currentTime), true] : command === "setVolume" ? [100] : command === "setPlaybackRate" ? [value ?? 1] : [];
    youtubeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: command, args }), "https://www.youtube-nocookie.com");
  }

  function toggle() {
    if (isYouTubeAudio) {
      if (!playing) sendYouTube("setVolume");
      sendYouTube(playing ? "pauseVideo" : "playVideo");
      setPlaying((value) => { const next = !value; onPlayingChange?.(next); return next; });
      return;
    }
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      if (a.error) a.load();
      setAudioError(null);
      void a.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
    } else { a.pause(); }
  }

  function skip(secs: number) {
    if (isYouTubeAudio) {
      const nextTime = Math.max(0, currentTime + secs);
      sendYouTube("seekTo", nextTime);
      setCurrentTime(nextTime);
      return;
    }
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(a.duration, a.currentTime + secs));
  }

  function setPlaybackSpeed(s: number) {
    if (isYouTubeAudio) {
      sendYouTube("setPlaybackRate", s);
      setSpeed(s);
      onSpeedChange?.(s);
      setSpeedMenuOpen(false);
      return;
    }
    const a = audioRef.current;
    if (a) a.playbackRate = s;
    setSpeed(s);
    onSpeedChange?.(s);
    setSpeedMenuOpen(false);
  }

  fullscreenActionRef.current = { toggle, skip, setSpeed: setPlaybackSpeed };
  useEffect(() => {
    const controls: FullscreenNarrationControls = {
      toggle: () => fullscreenActionRef.current.toggle(),
      skip: (seconds) => fullscreenActionRef.current.skip(seconds),
      setSpeed: (nextSpeed) => fullscreenActionRef.current.setSpeed(nextSpeed),
    };
    onFullscreenControlsReady?.(controls);
    return () => onFullscreenControlsReady?.(null);
  }, [onFullscreenControlsReady]);

  function seekTo(nextTime: number) {
    const boundedTime = Math.max(0, Math.min(duration || nextTime, nextTime));
    if (isYouTubeAudio) {
      sendYouTube("seekTo", boundedTime);
      return;
    }
    const a = audioRef.current;
    if (a) a.currentTime = boundedTime;
    setCurrentTime(boundedTime);
  }

  function fmt(s: number) {
    if (!s || !isFinite(s)) return "0:00";
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  }

  const speeds = [0.75, 1, 1.25, 1.5];

  useEffect(() => { onProgressChange?.({ currentTime, duration }); }, [currentTime, duration, onProgressChange]);

  return (
    <div className="relative flex w-full min-w-0 flex-col gap-1" onBlur={(event) => { const next = event.relatedTarget as Node | null; if (!event.currentTarget.contains(next) && !speedMenuPortalRef.current?.contains(next)) setSpeedMenuOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setSpeedMenuOpen(false); }}>
      {isYouTubeAudio ? <iframe
        ref={youtubeRef}
        title="Study audio"
        className="pointer-events-none absolute size-px opacity-0"
        src={`https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&controls=0&playsinline=1&rel=0&modestbranding=1&origin=${encodeURIComponent(typeof window === "undefined" ? "" : window.location.origin)}`}
        allow="autoplay; encrypted-media"
        onLoad={() => sendYouTube("setVolume")}
      /> : <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onPlay={() => { setPlaying(true); onPlayingChange?.(true); setAudioError(null); setAutoplayBlocked(false); }}
        onError={() => { setPlaying(false); onPlayingChange?.(false); setAudioError("Narration could not load. Tap play to retry."); }}
        onPause={() => { setPlaying(false); onPlayingChange?.(false); }}
        onEnded={() => { setPlaying(false); onPlayingChange?.(false); setCurrentTime(duration); setOriginalFinished(true); onEnded?.(); }}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration ?? 0)}
      />}

      {autoplayBlocked ? <p className="text-[10px] font-semibold text-amber-700">Tap play to start narration.</p> : null}
      <div className="flex w-full min-w-0 items-center gap-1.5 sm:gap-2 lg:gap-1 2xl:gap-2.5">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause narration" : "Play narration"} className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--br-action)] text-on-dark transition hover:brightness-95 lg:size-9 2xl:size-10">
          {playing ? <Pause size={14} fill="currentColor" className="lg:size-4" /> : <Play size={14} fill="currentColor" className="ml-0.5 lg:size-4" />}
        </button>
        {translationEnabled && !isYouTubeAudio && originalFinished ? <button type="button" disabled={translationState === "loading" || translationState === "playing"} onClick={() => void playNarrationTranslation({ lessonId, slideId, src, sourceType, onState: (state, message) => { setTranslationState(state); setTranslationError(message ?? null); } })} aria-label={narrationLanguage === "bn" ? "Listen in English" : "Listen in Bangla"} title={narrationLanguage === "bn" ? "Listen in English" : "Listen in Bangla"} className="grid size-7 shrink-0 place-items-center rounded-full text-[var(--br-chart-primary)] disabled:opacity-50">{translationState === "loading" ? <span className="size-3 animate-spin rounded-full border-2 border-[var(--br-chart-primary)]/30 border-t-[var(--br-chart-primary)]" /> : <Languages size={14} />}</button> : null}
        {isYouTubeAudio ? <span className="flex min-w-0 flex-1 items-center gap-1 text-[11px] font-semibold text-[var(--br-text-muted)]"><Music2 size={13} className="shrink-0" />Study audio</span> : <>
          <span className="shrink-0 whitespace-nowrap text-[12px] font-bold tabular-nums text-[var(--br-text)]">{fmt(currentTime)} / {fmt(duration)}</span>
          <input type="range" min={0} max={Math.max(duration, 1)} step={0.1} value={Math.min(currentTime, duration || 0)} disabled={duration <= 0} onChange={(event) => seekTo(Number(event.currentTarget.value))} aria-label="Narration position" className="h-1.5 min-w-0 flex-1 cursor-pointer accent-violet-600 disabled:cursor-default lg:min-w-[56px] lg:h-2 2xl:min-w-[72px]" style={{ accentColor: "var(--br-chart-primary)" }} />
        </>}
        <button type="button" onClick={() => skip(-5)} disabled={isYouTubeAudio} aria-label="Back 5 seconds" className="relative grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10 disabled:opacity-50 lg:size-8 2xl:size-9"><RotateCcw size={20} className="lg:size-5" /><span className="absolute text-[10px] font-black leading-none">5</span></button>
        <button type="button" onClick={() => skip(5)} disabled={isYouTubeAudio} aria-label="Forward 5 seconds" className="relative grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10 disabled:opacity-50 lg:size-8 2xl:size-9"><RotateCcw size={20} className="scale-x-[-1] lg:size-5" /><span className="absolute text-[10px] font-black leading-none">5</span></button>
        <span aria-hidden="true" className="mx-0 h-6 w-px shrink-0 bg-[var(--br-border)] lg:mx-0 lg:h-7 2xl:mx-1" />
        <div className="relative shrink-0">
          <button ref={speedButtonRef} type="button" onClick={() => setSpeedMenuOpen((open) => !open)} aria-label={`Playback speed ${speed.toFixed(1)} times`} aria-expanded={speedMenuOpen} aria-haspopup="menu" className="flex h-9 items-center gap-1 rounded-lg px-1.5 text-[13px] font-extrabold text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10 lg:h-10 lg:gap-1 lg:pl-1 lg:pr-0.5 lg:text-[13px]">
            {speed.toFixed(1)}× <ChevronDown size={16} className="lg:size-4" />
          </button>
        </div>
      </div>
      {speedMenuOpen && speedMenuPosition && typeof document !== "undefined" ? createPortal(<div ref={speedMenuPortalRef} role="menu" aria-label="Playback speed" className="fixed z-[1000] min-w-24 rounded-xl border border-[var(--br-surface-strong)] bg-white p-1 shadow-xl" style={{ top: speedMenuPosition.top, left: speedMenuPosition.left, width: 104, maxHeight: "min(148px, calc(100dvh - 16px))", overflowY: "auto" }}>
        {speeds.map((s) => <button key={s} type="button" role="menuitemradio" aria-checked={speed === s} onClick={() => setPlaybackSpeed(s)} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-bold ${speed === s ? "bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]" : "text-[var(--br-text)] hover:bg-[var(--br-canvas-elevated)]"}`}>{s === 1 ? "1.0×" : `${s}×`}</button>)}
      </div>, document.body) : null}
      {audioError ? <p role="alert" className="text-[10px] text-red-700">{audioError}</p> : null}
      {translationError ? <p className="text-[10px] text-red-700">{translationError}</p> : null}
    </div>
  );
}

export function BuilderLessonPlayer({
  lesson, slides: sourceSlides, phaseItems = [], practiceLinks = [], blocks, activities, initialProgress, activityAttempts = [], initialNotes = {}, narrationMap = {}, narrationConfigMap = {}, courseItemId = null, courseFeatureImageUrl = null, backHref = "/courses", liveSession = null, startInReviewMode = false, initialSlideNumber, resumeSlideNumber, resumePhaseItemId, initialTab, focusActivityId = null, classroomId, practiceModuleMode = false, instantClass,
}: {
  lesson: Lesson; slides: Slide[]; blocks: Block[]; activities: Activity[];
  phaseItems?: LessonPhaseItem[]; practiceLinks?: PracticeLearnLink[];
  initialProgress: Progress; activityAttempts?: ActivityAttempt[];
  initialNotes?: Record<string, string>;
  narrationMap?: Record<string, string>;
  narrationConfigMap?: Record<string, { translationEnabled: boolean; narrationLanguage: "en" | "bn"; sourceType?: "RECORDED" | "UPLOADED" | "LINK"; transcript?: string; glossary?: unknown[]; wordTimings?: Json | null }>;
  courseItemId?: string | null;
  courseFeatureImageUrl?: string | null;
  backHref?: string;
  liveSession?: LiveSessionMode | null;
  startInReviewMode?: boolean;
  initialSlideNumber?: number;
  resumeSlideNumber?: number;
  resumePhaseItemId?: string | null;
  initialTab?: "learn" | "practice";
  focusActivityId?: string | null;
  classroomId?: string;
  practiceModuleMode?: boolean;
  instantClass?: InstantClassMode;
}) {
  const inInstantClass = Boolean(instantClass);
  const requestedTemplate = lesson.lesson_template ?? "LAP";
  const standaloneTemplate = !liveSession && !instantClass && !practiceModuleMode;
  const template: LessonTemplate = standaloneTemplate ? requestedTemplate : "LAP";
  const slides = useMemo(() => {
    if (!standaloneTemplate) return sourceSlides;
    if (template === "LAP") {
      const learnItems = phaseItems.filter((item) => item.phase === "LEARN");
      return sourceSlides.map((source) => ({
        ...source,
        phase_item_id: learnItems.find((item) => item.slide_id === source.id)?.id,
      }));
    }
    let items = phaseItems;
    if (!items.length) {
      const learnSlides = sourceSlides.filter((candidate) => blocks.some((block) => block.slide_id === candidate.id));
      const practiceSlides = sourceSlides.filter((candidate) => activities.some((activity) => activity.slide_id === candidate.id));
      items = [
        ...learnSlides.map((candidate, index) => ({ id: `legacy-learn-${candidate.id}`, lesson_id: lesson.id, slide_id: candidate.id, phase: "LEARN" as const, position: index + 1 })),
        ...practiceSlides.map((candidate, index) => ({ id: `legacy-practice-${candidate.id}`, lesson_id: lesson.id, slide_id: candidate.id, phase: "PRACTICE" as const, position: index + 1 })),
      ];
    }
    items = items.filter((item) => item.phase === "LEARN"
      ? blocks.some((block) => block.slide_id === item.slide_id)
      : activities.some((activity) => activity.slide_id === item.slide_id));
    const steps = resolveLessonPlayerSteps({ template, phaseItems: items, links: practiceLinks });
    return steps.flatMap((step) => {
      if (step.type !== "LEARN" && step.type !== "PRACTICE") return [];
      const source = sourceSlides.find((candidate) => candidate.id === step.item.slide_id);
      return source ? [{ ...source, player_phase: step.type, phase_item_id: step.item.id }] : [];
    });
  }, [activities, blocks, lesson.id, phaseItems, practiceLinks, sourceSlides, standaloneTemplate, template]);
  const instantIndex = instantClass?.selection.index;
  const instantTab = instantClass?.selection.tab;
  const instantActivityId = instantClass?.selection.activityId;
  const resumePhaseIndex = resumePhaseItemId ? slides.findIndex((item) => item.phase_item_id === resumePhaseItemId) : -1;
  const resumeLegacyIndex = resumeSlideNumber ? slides.findIndex((item) => item.slide_number === resumeSlideNumber) : -1;
  const resumeTargetIndex = resumePhaseIndex >= 0 ? resumePhaseIndex : resumeLegacyIndex;
  const resolvedInitialSlideNumber = startInReviewMode ? 1 : initialSlideNumber ?? liveSession?.initialSlideNumber ?? initialProgress?.current_slide_number ?? 1;
  const savedPhaseIndex = initialSlideNumber === undefined && !startInReviewMode && initialProgress?.current_phase_item_id ? slides.findIndex((item) => item.phase_item_id === initialProgress.current_phase_item_id) : -1;
  const legacySlideIndex = slides.findIndex((item) => item.slide_number === resolvedInitialSlideNumber);
  const initialIndex = Math.max(0, Math.min(slides.length - 1, resumeTargetIndex >= 0 ? resumeTargetIndex : savedPhaseIndex >= 0 ? savedPhaseIndex : legacySlideIndex >= 0 ? legacySlideIndex : 0));
  const progressedPhase = initialProgress
    ? slides.find((item) => item.phase_item_id && item.phase_item_id === initialProgress.current_phase_item_id)?.player_phase ?? slides[initialIndex]?.player_phase
    : undefined;
  const [index, setIndex] = useState(initialIndex);
  const [hasStarted, setHasStarted] = useState(!standaloneTemplate);
  const [entryGatePhase, setEntryGatePhase] = useState<"LEARN" | "PRACTICE">(resumeTargetIndex >= 0 ? slides[resumeTargetIndex]?.player_phase ?? (template === "PO" ? "PRACTICE" : "LEARN") : template === "PO" ? "PRACTICE" : "LEARN");
  const [learnPhaseOpened, setLearnPhaseOpened] = useState(!standaloneTemplate || (template === "LAP" && Boolean(initialProgress)) || progressedPhase === "LEARN");
  const [practicePhaseOpened, setPracticePhaseOpened] = useState(!standaloneTemplate || (template === "LAP" && Boolean(initialProgress)) || progressedPhase === "PRACTICE");
  const [showLearnGate, setShowLearnGate] = useState(false);
  const [showPracticeGate, setShowPracticeGate] = useState(false);
  const [pendingPracticeIndex, setPendingPracticeIndex] = useState<number | null>(null);
  const [narrationEnded, setNarrationEnded] = useState(false);
  const [fixedDurationElapsed, setFixedDurationElapsed] = useState(false);
  const [narrationFallbackElapsed, setNarrationFallbackElapsed] = useState(false);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const autoplayAdvanceRef = useRef<() => void>(() => {});
  const autoplayTimerRemainingRef = useRef(30_000);
  const autoplayTimerStartedAtRef = useRef<number | null>(null);
  const autoplayTimerExpiredRef = useRef(false);
  const [narrationProgress, setNarrationProgress] = useState({ currentTime: 0, duration: 0 });
  const [narrationPlaying, setNarrationPlaying] = useState(false);
  const [narrationSpeed, setNarrationSpeed] = useState(1);
  const [fullscreenControlsOpen, setFullscreenControlsOpen] = useState(false);
  const [fullscreenSpeedMenuOpen, setFullscreenSpeedMenuOpen] = useState(false);
  const fullscreenNarrationControlsRef = useRef<FullscreenNarrationControls | null>(null);
  const registerFullscreenNarrationControls = useCallback((controls: FullscreenNarrationControls | null) => { fullscreenNarrationControlsRef.current = controls; }, []);
  const [openStudyPanels, setOpenStudyPanels] = useState<Array<"read" | "glossary" | "notes">>([]);
  const subtitleOverridesRef = useRef<Record<string, boolean>>({});
  const isStudyPanelOpen = (panel: "read" | "glossary" | "notes") => openStudyPanels.includes(panel);
  const toggleStudyPanel = (panel: "read" | "glossary" | "notes") => setOpenStudyPanels((current) => current.includes(panel) ? current.filter((item) => item !== panel) : [...current, panel]);
  const [fullScriptOpen, setFullScriptOpen] = useState(false);
  const [pinnedReadingGuide, setPinnedReadingGuide] = useState(false);
  const [selectedGlossaryEntry, setSelectedGlossaryEntry] = useState<NarrationGlossaryEntry | null>(null);
  const [lessonViewport, setLessonViewport] = useState<{ left: number; width: number } | null>(null);
  const [completed, setCompleted] = useState(Boolean(initialProgress?.completed));
  const [showCompletion, setShowCompletion] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(() => lesson.timer_minutes ? lesson.timer_minutes * 60 : null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [savedActivityAttempts, setSavedActivityAttempts] = useState<ActivityAttempt[]>(() => instantClass ? instantClass.responses.flatMap(response => {
    const activity = activities.find(item => item.id === response.activity_id);
    return activity ? [{lesson_slide_activity_id:activity.id,answers:response.answers,score:lessonActivityScore(activity,response.answers),total:lessonActivityTotalPoints(activity),completed_at:new Date().toISOString()}] : [];
  }) : activityAttempts);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpMenuPosition, setJumpMenuPosition] = useState<{ left: number; bottom: number } | null>(null);
  const jumpButtonRef = useRef<HTMLButtonElement>(null);
  const mobileSlideMapRef = useRef<HTMLDivElement>(null);
  const [practiceActivityIndex, setPracticeActivityIndex] = useState(0);
  const [reviewChecklistState, setReviewChecklistState] = useState<Record<string, boolean[]>>({});

  const [notesMap, setNotesMap] = useState<Record<string, string>>(
    typeof initialNotes === "object" && !Array.isArray(initialNotes) ? initialNotes : {}
  );
  const [notesSaved, setNotesSaved] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; horizontalScroller: HTMLElement | null; tableScrollLeft: number; imageStage: HTMLElement | null; imageZoom: number; multiTouch: boolean } | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [liveActivityStates, setLiveActivityStates] = useState<Record<string, { state: string; closesAt: string | null }>>({});
  const [liveTimerEndsAt, setLiveTimerEndsAt] = useState<string | null>(null);
  const [liveNavigationLocked, setLiveNavigationLocked] = useState(Boolean(liveSession?.navigationLocked || instantClass));
  const [, setLiveClock] = useState(0);
  const lastTeacherSlide = useRef<number | null>(liveSession?.initialSlideNumber ?? null);
  const lessonViewportRef = useRef<HTMLElement | null>(null);
  const isLiveStudent = liveSession?.role === "STUDENT" || Boolean(instantClass && !instantClass.creator);
  const isLiveTeacher = liveSession?.role === "TEACHER" || Boolean(instantClass?.creator);
  const classroomSessionId = classroomId ?? liveSession?.sessionId;
  useEffect(() => {
    if (classroomSessionId) window.dispatchEvent(new CustomEvent("brenup-classroom-position", { detail: { sessionId: classroomSessionId, slide: slides[index]?.slide_number ?? index + 1 } }));
  }, [classroomSessionId, index, slides]);
  useEffect(() => {
    const navigate = (event: Event) => {
      const detail = (event as CustomEvent<{ sessionId: string; slide: number }>).detail;
      if (!classroomSessionId || detail?.sessionId !== classroomSessionId || !Number.isInteger(detail.slide)) return;
      setIndex(Math.max(0, Math.min(slides.length - 1, detail.slide - 1)));
    };
    window.addEventListener("brenup-classroom-slide", navigate);
    return () => window.removeEventListener("brenup-classroom-slide", navigate);
  }, [classroomSessionId, slides.length]);

  useEffect(() => {
    if (instantIndex !== undefined) setIndex(Math.max(0, Math.min(slides.length - 1, instantIndex)));
  }, [instantIndex, slides.length]);
  const slide = slides[index] ?? null;

  useLayoutEffect(() => {
    const element = lessonViewportRef.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setLessonViewport(window.innerWidth >= 768 ? { left: rect.left, width: rect.width } : null);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); };
  }, []);

  useLiveRefresh(liveSession?.sessionId, "controls", async (signal) => {
    if (!liveSession) return;
    const data = await liveJson<{ current_slide_number?: number; timer_ends_at?: string | null; navigation_locked?: boolean; activities?: Array<{ activity_id: string; state: string; closes_at?: string | null }> }>(`/api/live/${liveSession.sessionId}/controls`, signal);
    if (signal.aborted) return;
    setLiveTimerEndsAt(data.timer_ends_at ?? null);
    setLiveNavigationLocked(Boolean(data.navigation_locked));
    setLiveActivityStates(Object.fromEntries((data.activities ?? []).filter((item) => item.activity_id).map((item) => [item.activity_id, { state: item.state, closesAt: item.closes_at ?? null }])));
    // Free navigation stays free between teacher moves. Only a new teacher
    // slide or an explicit navigation lock brings learners back into sync.
    if (isLiveStudent && data.current_slide_number && (data.navigation_locked || lastTeacherSlide.current !== data.current_slide_number)) {
      setIndex(Math.max(0, Math.min(slides.length - 1, data.current_slide_number - 1)));
    }
    lastTeacherSlide.current = data.current_slide_number ?? null;
  });

  useEffect(() => {
    if (!liveSession) return;
    const heartbeat = () => { void fetch(`/api/live/${liveSession.sessionId}/presence`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentSlideNumber: index + 1 }) }).catch(() => {}); };
    heartbeat(); const interval = window.setInterval(heartbeat, 15_000);
    return () => window.clearInterval(interval);
  }, [index, liveSession]);

  useEffect(() => {
    if (!liveSession) return;
    const hasActivityTimer = Object.values(liveActivityStates).some((activity) => Boolean(activity.closesAt));
    if (!liveTimerEndsAt && !hasActivityTimer) return;
    const interval = window.setInterval(() => setLiveClock((current) => current + 1), 1000);
    return () => window.clearInterval(interval);
  }, [liveSession, liveActivityStates, liveTimerEndsAt]);

  const blocksBySlide = useMemo(() => {
    const map = new Map<string, Block[]>();
    for (const block of blocks) map.set(block.slide_id, [...(map.get(block.slide_id) ?? []), block]);
    return map;
  }, [blocks]);

  const slideBlocks = slide ? blocksBySlide.get(slide.id) ?? [] : [];
  const slideActivities = useMemo(
    () => {
      if (!slide) return [];
      return activities.filter((activity) => activity.slide_id === slide.id);
    },
    [activities, slide]
  );
  const learnAvailable = slideBlocks.length > 0;
  const practiceAvailable = slideActivities.length > 0;
  const practiceFirst = slide?.content_order === "PRACTICE_FIRST";
  const defaultTab: "learn" | "practice" =
    slide?.player_phase === "PRACTICE" ? "practice" : slide?.player_phase === "LEARN" ? "learn" : practiceFirst && practiceAvailable ? "practice" : learnAvailable ? "learn" : practiceAvailable ? "practice" : "learn";
  const [activeTab, setActiveTab] = useState<"learn" | "practice">(defaultTab);
  const initialTabRef = useRef(initialTab);

  useEffect(() => {
    setActiveTab(template === "LAP" && initialTabRef.current === "practice" && practiceAvailable ? "practice" : template === "LAP" && initialTabRef.current === "learn" && learnAvailable ? "learn" : defaultTab);
    initialTabRef.current = undefined;
    // Only re-run when the slide itself changes, not on every re-render caused by, e.g., new attempts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide?.id, slide?.phase_item_id]);

  useEffect(() => {
    if (activeTab !== "practice" || !focusActivityId) return;
    const target = document.getElementById(`lesson-activity-${focusActivityId}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeTab, focusActivityId, slide?.id]);

  const instantActivityIndex = slideActivities.findIndex(activity => activity.id === instantActivityId);
  useEffect(() => {
    if (instantIndex === undefined) return;
    setActiveTab(instantTab ?? defaultTab);
    setPracticeActivityIndex(instantActivityIndex >= 0 ? instantActivityIndex : 0);
  }, [instantIndex, instantTab, instantActivityIndex, defaultTab]);

  const progressPercent = slides.length ? Math.round(((index + 1) / slides.length) * 100) : 0;
  const timerUrgent = remainingSeconds !== null && remainingSeconds <= 60;
  const liveTimerSeconds = liveSession && liveTimerEndsAt ? Math.max(0, Math.ceil((new Date(liveTimerEndsAt).getTime() - Date.now()) / 1000)) : null;
  const activityState = (activityId: string) => liveActivityStates[activityId] ?? { state: "CLOSED", closesAt: null };
  const liveActivitySeconds = (activityId: string) => {
    const closesAt = activityState(activityId).closesAt;
    return closesAt ? Math.max(0, Math.ceil((new Date(closesAt).getTime() - Date.now()) / 1000)) : null;
  };
  function formatTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }
  const latestAttemptByActivity = useMemo(() => {
    const map = new Map<string, ActivityAttempt>();
    for (const attempt of savedActivityAttempts) {
      const id = attempt.lesson_slide_activity_id;
      if (id && !map.has(id)) {
        const activity = activities.find((candidate) => candidate.id === id);
        const expectedTotal = activity ? lessonActivityTotalPoints({ id: activity.id, activity_type: activity.activity_type, activity_data: activity.activity_data }) : attempt.total;
        const normalized = normalizeDisplayScore(attempt.score, attempt.total, expectedTotal);
        map.set(id, { ...attempt, ...normalized });
      }
    }
    return map;
  }, [activities, savedActivityAttempts]);
  const slideActivityIds = slideActivities.map((activity) => activity.id).join(",");
  useEffect(() => {
    const firstIncomplete = slideActivities.findIndex((activity) => !latestAttemptByActivity.has(activity.id));
    if (!inInstantClass) setPracticeActivityIndex(firstIncomplete >= 0 ? firstIncomplete : 0);
  }, [latestAttemptByActivity, slide?.id, slideActivityIds, slideActivities, inInstantClass]);
  const totalLessonMarks = useMemo(
    () => activities.reduce((sum, activity) => sum + lessonActivityTotalPoints({
      id: activity.id,
      activity_type: activity.activity_type,
      activity_data: activity.activity_data
    }), 0),
    [activities]
  );
  const earnedLessonMarks = activities.reduce((sum, activity) => sum + (latestAttemptByActivity.get(activity.id)?.score ?? 0), 0);
  const lessonPercent = totalLessonMarks ? Math.round((earnedLessonMarks / totalLessonMarks) * 100) : 0;
  const lessonGrade = lessonPercent >= 90 ? "Excellent" : lessonPercent >= 75 ? "Strong" : lessonPercent >= 60 ? "Good" : lessonPercent >= 40 ? "Developing" : "Keep practising";
  const totalLessonQuestions = useMemo(() => activities.reduce((sum, activity) => sum + activityQuestionCount(activity), 0), [activities]);
  const attemptedActivities = latestAttemptByActivity.size;

  const requiredReviewChecklistBlocks = useMemo(
    () => blocks.filter((block) => {
      if (block.block_type !== "REVIEW_CHECKLIST") return false;
      const content = block.content && typeof block.content === "object" && !Array.isArray(block.content) ? block.content as Record<string, unknown> : {};
      return content.require_completion === true && Array.isArray(content.items) && content.items.length > 0;
    }),
    [blocks]
  );
  const reviewChecklistComplete = requiredReviewChecklistBlocks.every((block) => {
    const content = block.content && typeof block.content === "object" && !Array.isArray(block.content) ? block.content as Record<string, unknown> : {};
    const items = Array.isArray(content.items) ? content.items : [];
    return items.every((_, itemIndex) => reviewChecklistState[block.id]?.[itemIndex] === true);
  });
  const reviewChecklistBlocked = requiredReviewChecklistBlocks.length > 0 && !reviewChecklistComplete;

  // Creator-controlled gate: only meaningful when Practice is set first on this slide,
  // and only while the learner hasn't yet submitted every activity on it.
  const practiceSubmitted = slideActivities.length > 0 && slideActivities.every((a) => latestAttemptByActivity.has(a.id));
  const learnLocked = practiceFirst && Boolean(slide?.require_practice_before_learn) && practiceAvailable && !practiceSubmitted && !instantClass?.creator;
  const activePracticeActivity = slideActivities[practiceActivityIndex] ?? slideActivities[0] ?? null;
  const displayedSlideTitle = template === "LTP" && slide?.player_phase === "PRACTICE"
    ? practiceActivityTitle(activePracticeActivity) ?? "Practice"
    : slide?.title;

  function handleActivityNext() {
    if (practiceActivityIndex < slideActivities.length - 1) {
      selectPracticeActivity(practiceActivityIndex + 1);
      return;
    }
    if (!practiceModuleMode) move(1);
  }

  function selectPracticeActivity(next: number) {
    if (instantClass?.paused) return;
    setPracticeActivityIndex(next);
    if (instantClass?.creator) void instantClass.onSelect({...instantClass.selection, tab:"practice", activityId:slideActivities[next]?.id});
  }

  function selectTab(tab: "learn" | "practice") {
    if (tab === "learn" && (!learnAvailable || learnLocked)) return;
    if (tab === "practice" && !practiceAvailable) return;
    if (instantClass?.paused) return;
    setActiveTab(tab);
    if (instantClass?.creator) void instantClass.onSelect({...instantClass.selection,tab,activityId:activePracticeActivity?.id});
  }

  // Narration for current slide
  const narrationUrl = slide ? (narrationMap[slide.id] ?? null) : null;
  // In Learn-And-Practice lessons, switching the content tab should not unmount
  // the shared slide narration player or interrupt playback. Phase-based LTP
  // lessons keep their existing rule: narration only belongs to Learn slides.
  const narrationVisible = Boolean(slide)
    && slide.player_phase !== "PRACTICE"
    && (template === "LAP" || activeTab !== "practice");
  const narrationConfig = slide ? narrationConfigMap[slide.id] : undefined;
  const hasTranscript = Boolean(narrationConfig?.transcript?.trim());
  const hasGlossary = narrationGlossary(narrationConfig?.glossary).length > 0;
  const narrationWordTimings = useMemo(() => parseNarrationWordTimings(narrationConfig?.wordTimings)?.words ?? [], [narrationConfig?.wordTimings]);
  const transcriptWordCount = (narrationConfig?.transcript?.match(/[^\s]+/g) ?? []).filter((token) => /[\p{L}\p{M}\p{N}]/u.test(token)).length;
  const hasSyncedNarration = Boolean(narrationUrl && hasTranscript && transcriptWordCount > 0 && narrationWordTimings.length === transcriptWordCount);
  const fullscreenSubtitleOverlay = hasSyncedNarration && narrationVisible && (isStudyPanelOpen("read") || pinnedReadingGuide)
    ? <NarrationReadPreview transcript={narrationConfig?.transcript} glossary={narrationConfig?.glossary} wordTimings={narrationWordTimings} currentTime={narrationProgress.currentTime} duration={narrationProgress.duration} pinned={pinnedReadingGuide} onOpenScript={() => setFullScriptOpen(true)} onSelectTerm={setSelectedGlossaryEntry} showControls={false} fullscreenMode trailingAction={<div className="relative ml-1 flex shrink-0 items-center gap-1">
      <button type="button" onClick={() => fullscreenNarrationControlsRef.current?.toggle()} className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--br-action)] text-on-dark shadow-sm transition hover:brightness-95" aria-label={narrationPlaying ? "Pause narration" : "Play narration"} title={narrationPlaying ? "Pause narration" : "Play narration"}>{narrationPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" className="ml-0.5" />}</button>
      <div className="relative shrink-0">
        <button type="button" onClick={() => setFullscreenControlsOpen((open) => { if (open) setFullscreenSpeedMenuOpen(false); return !open; })} aria-label="More narration controls" aria-expanded={fullscreenControlsOpen} title="More narration controls" className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--br-action)] transition hover:bg-[var(--br-action)]/10"><MoreVertical size={20} /></button>
        {fullscreenControlsOpen ? <div className="absolute bottom-[calc(100%+9px)] right-0 z-50 flex items-center gap-1 rounded-full border border-[var(--br-surface-strong)] bg-white px-2 py-1.5 shadow-lg">
          <button type="button" onClick={() => fullscreenNarrationControlsRef.current?.skip(-5)} aria-label="Back 5 seconds" title="Back 5 seconds" className="relative grid size-9 shrink-0 place-items-center rounded-full text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10"><RotateCcw size={20} /><span className="absolute text-[10px] font-black leading-none">5</span></button>
          <button type="button" onClick={() => fullscreenNarrationControlsRef.current?.skip(5)} aria-label="Forward 5 seconds" title="Forward 5 seconds" className="relative grid size-9 shrink-0 place-items-center rounded-full text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10"><RotateCcw size={20} className="scale-x-[-1]" /><span className="absolute text-[10px] font-black leading-none">5</span></button>
          <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-[var(--br-border)]" />
          <div className="relative shrink-0">
            <button type="button" onClick={() => setFullscreenSpeedMenuOpen((open) => !open)} aria-label={`Playback speed ${narrationSpeed.toFixed(1)} times`} aria-haspopup="menu" aria-expanded={fullscreenSpeedMenuOpen} className="flex h-9 items-center gap-1 rounded-full px-2 text-[13px] font-extrabold text-[var(--br-chart-primary)] transition hover:bg-[var(--br-chart-primary)]/10">{narrationSpeed.toFixed(1)}× <ChevronDown size={16} /></button>
            {fullscreenSpeedMenuOpen ? <div role="menu" aria-label="Playback speed" className="absolute bottom-[calc(100%+8px)] right-0 z-[60] min-w-24 rounded-xl border border-[var(--br-surface-strong)] bg-white p-1 shadow-lg">
              {[0.75, 1, 1.25, 1.5].map((speed) => <button key={speed} type="button" role="menuitemradio" aria-checked={narrationSpeed === speed} onClick={() => { fullscreenNarrationControlsRef.current?.setSpeed(speed); setFullscreenSpeedMenuOpen(false); }} className={`block w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-bold ${narrationSpeed === speed ? "bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]" : "text-[var(--br-text)] hover:bg-[var(--br-canvas-elevated)]"}`}>{speed === 1 ? "1.0×" : `${speed}×`}</button>)}
            </div> : null}
          </div>
        </div> : null}
      </div>
    </div>} />
    : undefined;
  const handlePreciseNarrationTimeChange = useCallback((currentTime: number) => {
    setNarrationProgress((previous) => previous.currentTime === currentTime ? previous : { ...previous, currentTime });
  }, []);

  useEffect(() => {
    setNarrationProgress({ currentTime: 0, duration: 0 });
    const slideOverride = slide?.id ? subtitleOverridesRef.current[slide.id] : undefined;
    const shouldOpenSubtitles = hasSyncedNarration && slide?.player_phase !== "PRACTICE" && slideOverride !== false;
    setOpenStudyPanels((current) => {
      const withoutSubtitles = current.filter((panel) => panel !== "read");
      return shouldOpenSubtitles ? [...withoutSubtitles, "read"] : withoutSubtitles;
    });
    setPinnedReadingGuide(false);
    setFullScriptOpen(false);
    setSelectedGlossaryEntry(null);
  }, [slide?.id, hasSyncedNarration, slide?.player_phase]);

  const instantNotesKey = instantClass ? `brenup:instant-notes:${instantClass.notesKey}:${lesson.id}` : null;
  useEffect(() => {
    if (!instantNotesKey) return;
    try { const saved = JSON.parse(localStorage.getItem(instantNotesKey) || "{}"); if (saved && typeof saved === "object" && !Array.isArray(saved)) setNotesMap(Object.fromEntries(Object.entries(saved).filter(([,value]) => typeof value === "string")) as Record<string,string>); } catch { /* Local notes are optional. */ }
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [instantNotesKey]);
  const saveNotes = useCallback((map: Record<string, string>) => {
    if (instantNotesKey) {
      try { localStorage.setItem(instantNotesKey, JSON.stringify(map)); setNotesSaved(true); }
      catch { setMessage("Your browser could not save these notes. Copy them before leaving."); }
      return;
    }
    fetch(`/api/lessons/${lesson.id}/progress`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notes: map }),
    }).then((r) => { if (r.ok) setNotesSaved(true); });
  }, [lesson.id, instantNotesKey]);

  function handleNotesChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    if (!slide) return;
    const text = e.target.value;
    const updated = { ...notesMap, [slide.id]: text };
    setNotesMap(updated);
    setNotesSaved(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => saveNotes(updated), 800);
  }

  useEffect(() => {
    if (!notesSaved) return;
    const t = setTimeout(() => setNotesSaved(false), 2000);
    return () => clearTimeout(t);
  }, [notesSaved]);

  const saveProgress = useCallback((nextIndex: number, nextCompleted = completed) => {
    if (inInstantClass) return;
    fetch(`/api/lessons/${lesson.id}/progress`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ current_slide_number: slides[nextIndex]?.slide_number ?? nextIndex + 1, current_phase_item_id: slides[nextIndex]?.phase_item_id ?? null, completed: nextCompleted }),
    }).then((r) => {
      if (!r.ok) setMessage("Could not save progress.");
    }).catch(() => setMessage("Could not save progress."));
  }, [completed, lesson.id, inInstantClass, slides]);

  function scheduleProgressSave(nextIndex: number, nextCompleted = completed) {
    if (progressSaveRef.current) clearTimeout(progressSaveRef.current);
    progressSaveRef.current = setTimeout(() => saveProgress(nextIndex, nextCompleted), 250);
  }

  function canOpenSlide(item: Slide | undefined) {
    if (!item || !standaloneTemplate) return Boolean(item);
    if (template === "LAP") return hasStarted || Boolean(initialProgress);
    const phase = item.player_phase ?? "LEARN";
    return phase === "PRACTICE" ? practicePhaseOpened : learnPhaseOpened;
  }

  function move(direction: -1 | 1) {
    if (isLiveStudent && liveNavigationLocked) return;
    const next = Math.max(0, Math.min(slides.length - 1, index + direction));
    if (next === index) return;
    if (template === "LTP" && direction === 1 && slides[index]?.player_phase === "LEARN" && slides[next]?.player_phase === "PRACTICE" && !practicePhaseOpened) {
      setPendingPracticeIndex(next);
      setShowPracticeGate(true);
      return;
    }
    if (!canOpenSlide(slides[next])) return;
    jumpTo(next);
  }

  function startPracticePhase() {
    const next = pendingPracticeIndex ?? slides.findIndex((item) => item.player_phase === "PRACTICE");
    if (next < 0) return;
    setHasStarted(true);
    setPracticePhaseOpened(true);
    setShowPracticeGate(false);
    setPendingPracticeIndex(null);
    setIndex(next);
    scheduleProgressSave(next);
  }

  function startEntryGate() {
    setHasStarted(true);
    if (resumeTargetIndex >= 0 && (slides[resumeTargetIndex]?.player_phase ?? entryGatePhase) === entryGatePhase) {
      const resumePhase = slides[resumeTargetIndex]?.player_phase ?? entryGatePhase;
      if (resumePhase === "PRACTICE") setPracticePhaseOpened(true);
      else setLearnPhaseOpened(true);
      setIndex(resumeTargetIndex);
      scheduleProgressSave(resumeTargetIndex);
      return;
    }
    if (entryGatePhase === "PRACTICE") {
      const next = slides.findIndex((item) => item.player_phase === "PRACTICE");
      setPracticePhaseOpened(true);
      if (next >= 0) { setIndex(next); scheduleProgressSave(next); }
      return;
    }
    const learnStart = slides.findIndex((item) => item.player_phase === "LEARN");
    const next = learnStart >= 0 ? learnStart : 0;
    setLearnPhaseOpened(true);
    if (slides.length) { setIndex(next); scheduleProgressSave(next); }
  }

  function startLearnPhase() {
    const next = learnRailStart >= 0 ? learnRailStart : 0;
    setHasStarted(true);
    setLearnPhaseOpened(true);
    setShowLearnGate(false);
    setIndex(next);
    scheduleProgressSave(next);
  }

  function jumpTo(next: number) {
    if (isLiveStudent && liveNavigationLocked) return;
    const normalized = Math.max(0, Math.min(slides.length - 1, next));
    if (!canOpenSlide(slides[normalized])) return;
    setJumpOpen(false);
    if (instantClass) {
      if (instantClass.creator && !instantClass.paused && normalized !== index) void instantClass.onSelect({...instantClass.selection,index:normalized,tab:undefined,activityId:undefined});
      return;
    }
    if (normalized === index) return;
    setIndex(normalized);
    setMessage(null);
    scheduleProgressSave(normalized);
    if (isLiveTeacher && liveSession) {
      void fetch(`/api/live/${liveSession.sessionId}/state`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ currentSlideNumber: normalized + 1 }) })
        .then((response) => { if (!response.ok) throw new Error(); notifyLiveRoom(liveSession.sessionId, "controls"); })
        .catch(() => setMessage("Could not sync this slide. Check your connection and try again."));
    }
  }

  useEffect(() => {
    setNarrationEnded(false);
    setFixedDurationElapsed(false);
    setNarrationFallbackElapsed(false);
    autoplayTimerExpiredRef.current = false;
    autoplayTimerRemainingRef.current = (lesson.autoplay_mode === "FIXED_DURATION"
      ? Math.max(5, Math.min(600, lesson.autoplay_duration_seconds ?? 30)) * 1000
      : 30_000);
  }, [slide?.id, slide?.phase_item_id, lesson.autoplay_duration_seconds, lesson.autoplay_mode]);

  const autoplayConfigured = standaloneTemplate
    && supportsAutoplay(template)
    && Boolean(lesson.autoplay_enabled)
    && slide?.player_phase !== "PRACTICE"
    && hasStarted
    && !showLearnGate
    && !showPracticeGate
    && (!completed || template === "LTP");
  const autoplayActive = autoplayConfigured && !autoplayPaused;
  const learnRailStart = !standaloneTemplate ? -1 : template === "LTP" ? slides.findIndex((item) => item.player_phase === "LEARN") : template === "LO" ? 0 : -1;
  const practiceRailStart = !standaloneTemplate ? -1 : template === "LTP" ? slides.findIndex((item) => item.player_phase === "PRACTICE") : template === "PO" && slides.length ? 0 : -1;
  const showLearnRailMarker = learnRailStart >= 0 && slides.length > 0;
  const showPracticeRailMarker = practiceRailStart >= 0;
  const pinnedMobileRailPhase = showPracticeRailMarker && slide?.player_phase === "PRACTICE" ? "PRACTICE" : showLearnRailMarker ? "LEARN" : showPracticeRailMarker ? "PRACTICE" : null;

  function openLearnGate() {
    if (learnRailStart < 0) return;
    setShowLearnGate(true);
    setShowPracticeGate(false);
    setPendingPracticeIndex(null);
  }

  function openPracticeGate() {
    if (practiceRailStart < 0) return;
    setPendingPracticeIndex(practiceRailStart);
    setShowLearnGate(false);
    setShowPracticeGate(true);
  }

  function selectGate(phase: "LEARN" | "PRACTICE") {
    if (!hasStarted) {
      setEntryGatePhase(phase);
      return;
    }
    if (phase === "LEARN") openLearnGate();
    else openPracticeGate();
  }

  function selectGateSlide(next: number) {
    setHasStarted(true);
    setShowLearnGate(false);
    setShowPracticeGate(false);
    setPendingPracticeIndex(null);
    jumpTo(next);
  }

  const unlockedPhases: Array<"LEARN" | "PRACTICE"> = [
    ...(learnPhaseOpened ? ["LEARN" as const] : []),
    ...(practicePhaseOpened ? ["PRACTICE" as const] : []),
    ...(template === "LAP" && (hasStarted || Boolean(initialProgress)) ? ["LEARN" as const, "PRACTICE" as const] : []),
  ];
  useEffect(() => {
    if (!autoplayActive) return;
    const mode = lesson.autoplay_mode ?? "NARRATION_DURATION";
    if (mode === "NARRATION_DURATION" && narrationUrl) return;
    const timeoutMs = Math.max(0, autoplayTimerRemainingRef.current);
    const startedAt = Date.now();
    autoplayTimerStartedAtRef.current = startedAt;
    const timer = window.setTimeout(() => {
      autoplayTimerExpiredRef.current = true;
      autoplayTimerRemainingRef.current = 0;
      if (mode === "FIXED_DURATION") setFixedDurationElapsed(true);
      else setNarrationFallbackElapsed(true);
    }, timeoutMs);
    return () => {
      window.clearTimeout(timer);
      if (!autoplayTimerExpiredRef.current && autoplayTimerStartedAtRef.current === startedAt) {
        autoplayTimerRemainingRef.current = Math.max(0, timeoutMs - (Date.now() - startedAt));
        autoplayTimerStartedAtRef.current = null;
      }
    };
  }, [autoplayActive, index, lesson.autoplay_mode, narrationUrl, slide?.phase_item_id]);

  useEffect(() => {
    if (!autoplayActive) return;
    const mode = lesson.autoplay_mode ?? "NARRATION_DURATION";
    const durationReady = mode === "FIXED_DURATION" && fixedDurationElapsed && (!narrationUrl || narrationEnded);
    const narrationReady = mode === "NARRATION_DURATION" && (narrationUrl ? narrationEnded : narrationFallbackElapsed);
    if (!durationReady && !narrationReady) return;
    const delay = mode === "NARRATION_DURATION" && narrationUrl ? 1000 : 0;
    const timer = window.setTimeout(() => autoplayAdvanceRef.current(), delay);
    return () => window.clearTimeout(timer);
  }, [autoplayActive, fixedDurationElapsed, narrationEnded, narrationFallbackElapsed, lesson.autoplay_mode, narrationUrl, index, template, slides.length]);

  useEffect(() => {
    const mobileTrack = mobileSlideMapRef.current;
    const mobileActive = mobileTrack?.querySelector<HTMLElement>(`[data-slide-index="${index}"]`);
    if (mobileTrack && mobileActive) {
      const trackRect = mobileTrack.getBoundingClientRect();
      const activeRect = mobileActive.getBoundingClientRect();
      const activeCenter = activeRect.left + activeRect.width / 2;
      const trackCenter = trackRect.left + mobileTrack.clientWidth / 2;
      mobileTrack.scrollTo({ left: mobileTrack.scrollLeft + activeCenter - trackCenter, behavior: "smooth" });
    }
  }, [index]);

  function handleLessonTouchMove(event: TouchEvent<HTMLElement>) {
    const start = touchStartRef.current;
    if (!start) return;
    if (event.touches.length > 1) {
      start.multiTouch = true;
      return;
    }
    const currentImageZoom = Number(start.imageStage?.dataset.imageZoom ?? 1);
    if (start.imageZoom > 1 || currentImageZoom > 1) return;
    const touch = event.touches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 8 || Math.abs(deltaX) < Math.abs(deltaY)) return;
    if (start.horizontalScroller) {
      const maxScrollLeft = start.horizontalScroller.scrollWidth - start.horizontalScroller.clientWidth;
      const tableCanScroll = deltaX < 0
        ? start.tableScrollLeft < maxScrollLeft - 2
        : start.tableScrollLeft > 2;
      if (tableCanScroll) return;
    }
    event.preventDefault();
    setIsDragging(true);
    setDragX(Math.max(-120, Math.min(120, deltaX)));
  }

  function handleLessonTouchEnd(event: TouchEvent<HTMLElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setIsDragging(false);
    if (isLiveStudent && liveNavigationLocked) return;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) {
      setDragX(0);
      return;
    }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    setDragX(0);
    if (start.multiTouch || start.imageZoom > 1 || Number(start.imageStage?.dataset.imageZoom ?? 1) > 1) return;
    if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
    if (start.horizontalScroller) {
      const maxScrollLeft = start.horizontalScroller.scrollWidth - start.horizontalScroller.clientWidth;
      const tableCanScroll = deltaX < 0
        ? start.tableScrollLeft < maxScrollLeft - 2
        : start.tableScrollLeft > 2;
      if (tableCanScroll) return;
      if (deltaX < 0 && index > 0) move(-1);
      if (deltaX > 0 && index < slides.length - 1) move(1);
      return;
    }
    if (deltaX < 0 && index < slides.length - 1) move(1);
    if (deltaX > 0 && index > 0) move(-1);
  }

  const finish = useCallback(() => {
    if (reviewChecklistBlocked) {
      setMessage("Check every review item before completing this lesson.");
      return;
    }
    setCompleted(true);
    setShowCompletion(true);
    setMessage("Lesson completed.");
    startTransition(() => saveProgress(index, true));
  }, [index, reviewChecklistBlocked, saveProgress]);

  autoplayAdvanceRef.current = () => {
    if (template === "LO" && index >= slides.length - 1) finish();
    else if (template === "LTP" && slide?.player_phase === "LEARN" && slides[index + 1]?.player_phase === "PRACTICE") {
      setPendingPracticeIndex(index + 1);
      setShowLearnGate(false);
      setShowPracticeGate(true);
    } else move(1);
  };

  function reviewLesson() {
    if (instantClass) { jumpTo(0); return; }
    setIndex(0);
    setMessage("Reviewing from slide 1.");
    scheduleProgressSave(0, true);
  }

  function retakeLesson() {
    if (instantClass) { jumpTo(0); setCompleted(false); setShowCompletion(false); return; }
    setCompleted(false);
    setShowCompletion(false);
    setReviewChecklistState({});
    setIndex(0);
    setRemainingSeconds(lesson.timer_minutes ? lesson.timer_minutes * 60 : null);
    setMessage("New attempt started. Your notes and past attempts are still available.");
    startTransition(() => saveProgress(0, false));
  }

  useEffect(() => {
    if (!lesson.timer_minutes || completed) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((current) => {
        if (current === null) return null;
        if (current <= 1) {
          window.clearInterval(interval);
          window.setTimeout(() => finish(), 0);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lesson.timer_minutes, completed, finish]);

  useEffect(() => {
    return () => {
      if (progressSaveRef.current) clearTimeout(progressSaveRef.current);
    };
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button")) return;
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  if (!slide) {
    return (
    <main className="mx-auto max-w-5xl px-4 py-10">
        <Link href={backHref} className="text-sm font-bold text-[var(--br-text-muted)] hover:text-[var(--br-chart-primary)]">Back to courses</Link>
        <div className="mt-6 rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-8 text-center text-sm font-semibold text-[var(--br-text-muted)] shadow-[var(--br-shadow)]">
          This lesson has no slides yet.
        </div>
      </main>
    );
  }

  if (standaloneTemplate && !hasStarted) {
    const choosingPractice = entryGatePhase === "PRACTICE";
    return <SystemLessonGate title={lesson.title} phase={choosingPractice ? "PRACTICE" : "START"} buttonLabel={choosingPractice ? "Start Practicing" : "Start Learning"} imageUrl={courseFeatureImageUrl} slides={slides.map((item) => ({ title: item.title, player_phase: item.player_phase }))} backHref={instantClass ? null : backHref} showPhaseIndicator={template !== "LAP"} autoplayAvailable={!choosingPractice && supportsAutoplay(template) && Boolean(lesson.autoplay_enabled)} autoplayPaused={autoplayPaused} unlockedPhases={unlockedPhases} onToggleAutoplay={() => setAutoplayPaused((value) => !value)} onSelectGate={selectGate} onSelectSlide={selectGateSlide} onStart={startEntryGate} />;
  }
  if (standaloneTemplate && showLearnGate) {
    return <SystemLessonGate title={lesson.title} phase="START" buttonLabel="Start Learning" imageUrl={courseFeatureImageUrl} slides={slides.map((item) => ({ title: item.title, player_phase: item.player_phase }))} backHref={instantClass ? null : backHref} showPhaseIndicator={template !== "LAP"} autoplayAvailable={supportsAutoplay(template) && Boolean(lesson.autoplay_enabled)} autoplayPaused={autoplayPaused} unlockedPhases={unlockedPhases} onToggleAutoplay={() => setAutoplayPaused((value) => !value)} onSelectGate={selectGate} onSelectSlide={selectGateSlide} onStart={startLearnPhase} />;
  }
  if (standaloneTemplate && showPracticeGate) {
    return <SystemLessonGate title={lesson.title} phase="PRACTICE" buttonLabel="Start Practicing" imageUrl={courseFeatureImageUrl} slides={slides.map((item) => ({ title: item.title, player_phase: item.player_phase }))} backHref={instantClass ? null : backHref} showPhaseIndicator={template !== "LAP"} unlockedPhases={unlockedPhases} onSelectGate={selectGate} onSelectSlide={selectGateSlide} onStart={startPracticePhase} />;
  }

  return (
    <main ref={lessonViewportRef} className="mx-auto max-w-7xl overflow-x-hidden px-1 sm:px-4 min-[1180px]:px-0">
      {showCompletion ? <LessonCompletionModal lessonTitle={lesson.title} score={earnedLessonMarks} total={totalLessonMarks} activitiesAttempted={attemptedActivities} totalQuestions={totalLessonQuestions} grade={lessonGrade} onClose={() => setShowCompletion(false)} onRetake={retakeLesson} /> : null}
      {isLiveTeacher && liveSession ? <LiveTeacherToolbar sessionId={liveSession.sessionId} activities={slideActivities.map((activity) => ({ id: activity.id, activity_type: activity.activity_type }))} navigationLocked={liveNavigationLocked} /> : null}

      <div className="grid min-w-0 grid-cols-1">
      <div
        className="relative min-w-0 overflow-hidden"
        style={{ touchAction: "pan-x pan-y" }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          const target = event.target as Element | null;
          if (target?.closest("[data-image-zoom-controls]")) {
            touchStartRef.current = null;
            return;
          }
          const horizontalScroller = target?.closest<HTMLElement>("[data-lesson-horizontal-scroll]") ?? null;
          const imageStage = target?.closest<HTMLElement>("[data-zoomable-image-stage]") ?? null;
          if (touch) touchStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
            horizontalScroller,
            tableScrollLeft: horizontalScroller?.scrollLeft ?? 0,
            imageStage,
            imageZoom: Number(imageStage?.dataset.imageZoom ?? 1),
            multiTouch: event.touches.length > 1,
          };
        }}
        onTouchMove={handleLessonTouchMove}
        onTouchCancel={() => {
          touchStartRef.current = null;
          setIsDragging(false);
          setDragX(0);
        }}
        onTouchEnd={handleLessonTouchEnd}
      >
        {dragX < -8 && slides[index + 1] ? (
          <div
            className="pointer-events-none absolute inset-0 rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-5 shadow-[var(--br-shadow)]"
            style={{
              transform: `translateX(calc(100% + ${dragX}px))`,
              transition: isDragging ? "none" : "transform 180ms ease"
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Next</p>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--br-dark-card)]">{slides[index + 1].title}</h2>
          </div>
        ) : null}
        {dragX > 8 && slides[index - 1] ? (
          <div
            className="pointer-events-none absolute inset-0 rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-5 shadow-[var(--br-shadow)]"
            style={{
              transform: `translateX(calc(-100% + ${dragX}px))`,
              transition: isDragging ? "none" : "transform 180ms ease"
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Previous</p>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--br-dark-card)]">{slides[index - 1].title}</h2>
          </div>
        ) : null}
        <div
          className="relative z-10 will-change-transform"
          style={{
            transform: `translateX(${dragX}px)`,
            transition: isDragging ? "none" : "transform 180ms ease"
          }}
        >

      {/* ── Full-width slide stage ── */}
      <div className="flex min-w-0 flex-col gap-4">

        <div className="relative">
          <FullscreenImageSessionProvider>
          <section key={slide.phase_item_id ?? slide.id} className={`rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-2 shadow-[var(--br-shadow)] sm:p-3 ${autoplayActive ? "animate-lesson-sweep" : ""}`}>
            {/* Slide header */}
            <div className="relative isolate mb-2 overflow-visible rounded-[20px] border border-[var(--br-surface-strong)] bg-white shadow-[var(--br-shadow)] sm:mb-3 sm:rounded-[22px]">
              {narrationVisible && narrationUrl ? <>
                {/* Desktop: the navy identity panel sweeps into the white narration panel. */}
                <svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block">
                  <path d="M17 0 H668 C649 0 631 15 629 34 C627.8 45.4 626 56 624 66 C620.4 84 603 100 584 100 H17 C9 100 0 89 0 76 V24 C0 11 9 0 17 0 Z" fill="var(--br-dark-card)" />
                </svg>
                  <div className="relative z-10 grid min-h-[96px] grid-cols-1 overflow-hidden rounded-[19px] bg-[var(--br-dark-card)] lg:min-h-[88px] lg:grid-cols-[minmax(0,1.67fr)_minmax(340px,1fr)] lg:overflow-visible lg:rounded-[21px] lg:bg-transparent">
                  <div className="min-w-0 bg-[var(--br-dark-card)] px-4 py-3 text-white lg:bg-transparent lg:px-5 lg:py-3">
                    <div className="flex min-w-0 flex-col gap-1.5 lg:flex-row lg:items-center lg:gap-3">
                      <div className="flex min-w-0 items-center gap-2 lg:hidden">
                        {!instantClass ? <Link href={backHref} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-[12px] font-extrabold text-white transition hover:text-white/80" aria-label="Back to course" title="Back to course"><ArrowLeft size={15} />Course</Link> : null}
                        {!instantClass && slide.section_label ? <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/55" /> : null}
                        {slide.section_label ? <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-white/85">{slide.section_label}</p> : null}
                      </div>
                      <div className="hidden min-w-0 items-center gap-3 lg:flex">
                        {!instantClass ? <Link href={backHref} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-extrabold text-[var(--br-dark-card)] shadow-sm transition hover:bg-white/90 lg:px-4" aria-label="Back to course" title="Back to course"><ArrowLeft size={15} />Course</Link> : null}
                        {!instantClass ? <span aria-hidden="true" className="h-12 w-px shrink-0 bg-white/55" /> : null}
                        <div className="min-w-0 flex-1">
                          {slide.section_label ? <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-white/85">{slide.section_label}</p> : null}
                          <h2 className="mt-1 line-clamp-2 text-[22px] font-extrabold leading-tight text-white">{displayedSlideTitle}</h2>
                        </div>
                      </div>
                      <h2 className="min-w-0 line-clamp-2 text-[22px] font-extrabold leading-tight text-white lg:hidden">{displayedSlideTitle}</h2>
                    </div>
                  </div>
                  <div className="relative z-10 mx-1 mb-1 mt-1 flex min-w-0 items-center rounded-[20px] border border-[var(--br-surface-strong)] bg-white px-2 py-1.5 shadow-sm lg:mx-0 lg:mb-0 lg:mt-0 lg:rounded-none lg:border-transparent lg:bg-transparent lg:px-2 lg:py-3 lg:shadow-none 2xl:px-5">
                    <NarrationPill key={slide.phase_item_id ?? slide.id} src={narrationUrl} lessonId={lesson.id} slideId={slide.id} sourceType={narrationConfig?.sourceType} translationEnabled={narrationConfig?.translationEnabled} narrationLanguage={narrationConfig?.narrationLanguage} wordTimings={narrationWordTimings} onProgressChange={setNarrationProgress} onPreciseTimeChange={handlePreciseNarrationTimeChange} onEnded={() => setNarrationEnded(true)} onPlayingChange={setNarrationPlaying} onSpeedChange={setNarrationSpeed} onFullscreenControlsReady={registerFullscreenNarrationControls} autoplayControlled={autoplayConfigured} />
                  </div>
                </div>
              </> : <div className="min-h-[96px] rounded-[19px] bg-[var(--br-dark-card)] px-4 py-3 text-white sm:min-h-[88px] sm:rounded-[21px] sm:px-5">
                <div className="flex min-h-0 min-w-0 flex-col justify-center gap-1.5 lg:min-h-[84px] lg:flex-row lg:items-center lg:justify-start lg:gap-3">
                  <div className="flex min-w-0 items-center gap-2 lg:hidden">
                    {!instantClass ? <Link href={backHref} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 text-[12px] font-extrabold text-white transition hover:text-white/80" aria-label="Back to course" title="Back to course"><ArrowLeft size={15} />Course</Link> : null}
                    {!instantClass && slide.section_label ? <span aria-hidden="true" className="h-5 w-px shrink-0 bg-white/55" /> : null}
                    {slide.section_label ? <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-white/75">{slide.section_label}</p> : null}
                  </div>
                  <div className="hidden min-w-0 items-center gap-3 lg:flex">
                    {!instantClass ? <Link href={backHref} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-extrabold text-[var(--br-dark-card)] shadow-sm transition hover:bg-white/90 lg:px-4" aria-label="Back to course" title="Back to course"><ArrowLeft size={15} />Course</Link> : null}
                    {!instantClass ? <span aria-hidden="true" className="h-12 w-px shrink-0 bg-white/55" /> : null}
                    <div className="min-w-0">
                      {slide.section_label ? <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-white/75">{slide.section_label}</p> : null}
                      <h2 className="mt-1 line-clamp-2 text-[20px] font-extrabold leading-tight sm:text-[22px]">{displayedSlideTitle}</h2>
                    </div>
                  </div>
                  <h2 className="min-w-0 line-clamp-2 text-[20px] font-extrabold leading-tight lg:hidden">{displayedSlideTitle}</h2>
                </div>
              </div>}
            </div>

            {/* ── Learn / Practice tabs — side by side at every breakpoint ── */}
            {template === "LAP" ? <LessonContentTabs activeTab={activeTab} learnAvailable={learnAvailable} practiceAvailable={practiceAvailable} learnLocked={learnLocked} selectTab={selectTab} /> : null}

            {!practiceModuleMode ? <div
              onTouchStart={(event) => { event.stopPropagation(); touchStartRef.current = null; }}
              onTouchMove={(event) => event.stopPropagation()}
              onTouchEnd={(event) => event.stopPropagation()}
              onTouchCancel={(event) => event.stopPropagation()}
              className="mb-4 flex w-full items-center gap-1 rounded-[16px] border border-[var(--br-surface-strong)] bg-white p-1 shadow-[var(--br-shadow)] [touch-action:pan-x_pan-y]"
            >
              {autoplayConfigured ? <button type="button" onClick={() => setAutoplayPaused((value) => !value)} className="flex h-9 w-10 shrink-0 flex-col items-center justify-center rounded-xl border border-[var(--br-surface-strong)] bg-surface text-[var(--br-chart-primary)] shadow-sm transition hover:bg-[var(--br-canvas-elevated)]" aria-pressed={!autoplayPaused} aria-label={autoplayPaused ? "Resume slide autoplay" : "Pause slide autoplay"} title={autoplayPaused ? "Resume slide autoplay" : "Pause slide autoplay"}><Timer size={14} /><span className="mt-0.5 text-[7px] font-black uppercase leading-none tracking-wide">{autoplayPaused ? "Paused" : "Auto"}</span></button> : null}
              <button type="button" onClick={() => mobileSlideMapRef.current?.scrollBy({ left: -180, behavior: "smooth" })} aria-label="Scroll to earlier slides" className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"><ChevronLeft size={15} /></button>
              {pinnedMobileRailPhase ? <div className="grid size-8 shrink-0 place-items-center rounded-full bg-white"><PhaseGateMarker phase={pinnedMobileRailPhase} onClick={pinnedMobileRailPhase === "PRACTICE" ? openPracticeGate : openLearnGate} compact /></div> : null}
              <div ref={mobileSlideMapRef} aria-label="Slide map; swipe to browse slide numbers and tap a number to open that slide" className="flex min-w-0 flex-1 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ touchAction: "pan-x pan-y" }}>
                {slides.map((item, slideIndex) => <Fragment key={item.phase_item_id ?? item.id}>
                  {showLearnRailMarker && pinnedMobileRailPhase !== "LEARN" && slideIndex === learnRailStart ? <PhaseGateMarker phase="LEARN" onClick={openLearnGate} compact /> : null}
                  {showPracticeRailMarker && pinnedMobileRailPhase !== "PRACTICE" && slideIndex === practiceRailStart ? <PhaseGateMarker phase="PRACTICE" onClick={openPracticeGate} compact /> : null}
                  <button type="button" data-slide-index={slideIndex} disabled={(isLiveStudent && liveNavigationLocked) || !canOpenSlide(item)} aria-current={slideIndex === index ? "step" : undefined} aria-label={`Go to slide ${slideIndex + 1}: ${item.title}`} title={item.title} onClick={() => jumpTo(slideIndex)} className={`grid size-8 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold transition disabled:cursor-not-allowed disabled:opacity-45 ${slideIndex === index ? item.player_phase === "PRACTICE" ? "border-[var(--br-chart-secondary)] bg-[var(--br-chart-secondary)] text-on-dark shadow-sm" : item.player_phase === "LEARN" ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)] text-on-dark shadow-sm" : "border-[var(--br-surface-strong)] bg-[var(--br-chart-primary)] text-on-dark shadow-sm" : `bg-surface text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)] ${item.player_phase === "PRACTICE" ? "border-[var(--br-chart-secondary)]" : item.player_phase === "LEARN" ? "border-[var(--br-chart-primary)]" : "border-[var(--br-surface-strong)]"}`}`}>{slideIndex + 1}</button>
                </Fragment>)}
              </div>
              <button type="button" onClick={() => mobileSlideMapRef.current?.scrollBy({ left: 180, behavior: "smooth" })} aria-label="Scroll to later slides" className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"><ChevronRight size={15} /></button>
            </div> : null}

            {/* ── Active panel ── */}
            {activeTab === "learn" ? (
              slideBlocks.length ? (
                <LessonBlockPreview blocks={slideBlocks} emptyText="No learner-visible content on this slide." checklistState={reviewChecklistState} onChecklistChange={(blockId, checkedItems) => setReviewChecklistState((current) => ({ ...current, [blockId]: checkedItems }))} fullscreenOverlay={fullscreenSubtitleOverlay} />
              ) : (
                <div className="grid min-h-40 place-items-center rounded-[16px] bg-[var(--br-canvas-elevated)] p-5 text-center text-sm font-semibold text-[var(--br-text-muted)]">
                  Take a moment to review this step, then continue when you are ready.
                </div>
              )
            ) : slideActivities.length ? (
              <div className="space-y-4">
                {activePracticeActivity ? <>
                  {slideActivities.length > 1 ? <div className="flex items-center gap-2" role="tablist" aria-label="Activities on this slide">{slideActivities.map((activity, activityIndex) => <button key={activity.id} type="button" role="tab" aria-selected={activityIndex === practiceActivityIndex} onClick={() => selectPracticeActivity(activityIndex)} className={`min-w-0 flex-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition sm:px-3 ${activityIndex === practiceActivityIndex ? "border-[var(--br-chart-secondary)] bg-[var(--br-chart-secondary)] text-on-dark shadow-sm" : "border-[var(--br-surface-strong)] bg-surface text-[var(--br-text-muted)] hover:border-[var(--br-chart-secondary)]/40 hover:bg-[var(--br-success-soft)] hover:text-[var(--br-chart-secondary)]"}`}>Activity {activityIndex + 1}</button>)}</div> : null}
                  {liveSession && !isLiveTeacher && (activityState(activePracticeActivity.id).state === "CLOSED" || liveActivitySeconds(activePracticeActivity.id) === 0) ? <div className="rounded-lg border border-dashed border-[var(--br-chart-primary)]/25 bg-[var(--br-surface-muted)] p-5 text-center text-sm font-semibold text-[var(--br-text-muted)]">{liveActivitySeconds(activePracticeActivity.id) === 0 ? "Time is up. Your teacher may extend or reveal this activity." : "Your teacher will open this activity when the class is ready."}</div> :
                    <div id={`lesson-activity-${activePracticeActivity.id}`}>
                      {liveSession && liveActivitySeconds(activePracticeActivity.id) !== null ? <p className="mb-2 text-xs font-extrabold text-[var(--br-chart-primary)]">Activity time: {formatTime(liveActivitySeconds(activePracticeActivity.id) ?? 0)}</p> : null}
                    <LessonActivityPanel
                      activity={{
                        id: activePracticeActivity.id,
                        activity_type: activePracticeActivity.activity_type,
                        activity_data: activePracticeActivity.activity_data,
                      }}
                    onNext={handleActivityNext}
                    nextLabel={practiceActivityIndex < slideActivities.length - 1 ? "Next activity" : practiceModuleMode ? "Finish activity" : "Next slide"}
                      lessonId={lesson.id}
                      courseItemId={courseItemId}
                      previewOnly={Boolean(instantClass)}
                      onPracticeSave={instantClass ? async answers => {
                        const response = await fetch(`${instantClass.api}/content`, {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"practice",activityId:activePracticeActivity.id,answers})});
                        if (!response.ok) { const result = await response.json(); throw new Error(result.error || "Could not save class practice."); }
                      } : undefined}
                      initialAttempt={latestAttemptByActivity.get(activePracticeActivity.id) ?? null}
                      preserveDraft={!lesson.timer_minutes}
                      attempts={savedActivityAttempts.filter((attempt) => attempt.lesson_slide_activity_id === activePracticeActivity.id)}
                      onSavedAttempt={(attempt) => {
                        const expectedTotal = lessonActivityTotalPoints({ id: activePracticeActivity.id, activity_type: activePracticeActivity.activity_type, activity_data: activePracticeActivity.activity_data });
                        const normalized = normalizeDisplayScore(attempt.score, attempt.total, expectedTotal);
                        setSavedActivityAttempts((current) => [{
                          id: attempt.id,
                          lesson_slide_activity_id: activePracticeActivity.id,
                          score: normalized.score,
                          total: normalized.total,
                          answers: attempt.answers,
                          completed_at: attempt.completed_at ?? new Date().toISOString(),
                          status: attempt.status,
                          grading_source: attempt.grading_source,
                        }, ...current]);
                        if (liveSession) {
                          void fetch(`/api/live/${liveSession.sessionId}/evidence`, {
                            method: "POST", headers: { "content-type": "application/json" },
                            body: JSON.stringify({ activityId: activePracticeActivity.id, score: attempt.score, total: attempt.total, answers: attempt.answers }),
                          }).then((response) => { if (response.ok) notifyLiveRoom(liveSession.sessionId, "progress"); }).catch(() => {});
                        }
                      }}
                      />
                    </div>}
                </> : null}
              </div>
            ) : (
              <div className="rounded-[22px] border border-[var(--br-surface-strong)] bg-surface p-5 text-sm font-semibold text-[var(--br-text-muted)] shadow-[var(--br-shadow)]">
                No activity on this slide. Use Next when you are ready.
              </div>
            )}
          </section>
          </FullscreenImageSessionProvider>
        </div>

      </div>
      </div>

      {/* ── In-flow study dock and bottom navigation ── */}
      <div className="mt-2">
          {narrationVisible && pinnedReadingGuide && hasTranscript ? <PinnedNarrationReadPreview anchor={lessonViewport} transcript={narrationConfig?.transcript} glossary={narrationConfig?.glossary} wordTimings={narrationWordTimings} currentTime={narrationProgress.currentTime} duration={narrationProgress.duration} pinned onTogglePin={() => { setPinnedReadingGuide(false); setOpenStudyPanels((current) => current.includes("read") ? current : [...current, "read"]); }} onOpenScript={() => { setPinnedReadingGuide(false); setOpenStudyPanels((current) => current.includes("read") ? current : [...current, "read"]); setFullScriptOpen(true); }} onSelectTerm={(entry) => { setPinnedReadingGuide(false); setSelectedGlossaryEntry(entry); }} /> : null}
          {narrationVisible && isStudyPanelOpen("read") && !pinnedReadingGuide ? <div className="mx-auto mb-2 w-full max-w-4xl"><NarrationReadPreview transcript={narrationConfig?.transcript} glossary={narrationConfig?.glossary} wordTimings={narrationWordTimings} currentTime={narrationProgress.currentTime} duration={narrationProgress.duration} pinned={false} onTogglePin={() => { setPinnedReadingGuide(true); setOpenStudyPanels((current) => current.filter((panel) => panel !== "read")); }} onOpenScript={() => setFullScriptOpen(true)} onSelectTerm={setSelectedGlossaryEntry} /></div> : null}
          <div className="mx-auto flex w-fit items-center gap-1 rounded-[16px] border border-[var(--br-surface-strong)] bg-white p-1.5 shadow-[var(--br-shadow)]">
            {narrationVisible ? <>
              <button type="button" disabled={!hasTranscript} onClick={() => { const nextOpen = !(isStudyPanelOpen("read") || pinnedReadingGuide); if (slide?.id) subtitleOverridesRef.current = { ...subtitleOverridesRef.current, [slide.id]: nextOpen }; setPinnedReadingGuide(false); setOpenStudyPanels((current) => nextOpen ? current.includes("read") ? current : [...current, "read"] : current.filter((panel) => panel !== "read")); if (!nextOpen) setFullScriptOpen(false); }} className={`inline-flex min-w-20 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${hasTranscript ? isStudyPanelOpen("read") || pinnedReadingGuide ? "bg-[var(--br-action)] text-on-dark" : "text-[var(--br-action)] hover:bg-[var(--br-action)]/10" : "cursor-not-allowed text-[var(--br-text-muted)] opacity-45"}`} title={hasTranscript ? "Toggle subtitles" : "No reading script on this slide"}><BookOpenText size={14} />Subtitle</button>
              <button type="button" disabled={!hasGlossary} onClick={() => toggleStudyPanel("glossary")} className={`inline-flex min-w-24 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${hasGlossary ? isStudyPanelOpen("glossary") ? "bg-[var(--br-action)] text-on-dark" : "text-[var(--br-action)] hover:bg-[var(--br-action)]/10" : "cursor-not-allowed text-[var(--br-text-muted)] opacity-45"}`} title={hasGlossary ? "Toggle glossary" : "No glossary on this slide"}><List size={14} />Glossary</button>
            </> : null}
            <button type="button" onClick={() => toggleStudyPanel("notes")} className={`inline-flex min-w-20 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${isStudyPanelOpen("notes") ? "bg-[var(--br-action)] text-on-dark" : "text-[var(--br-action)] hover:bg-[var(--br-action)]/10"}`}><NotebookPen size={14} />Notes</button>
          </div>
          {(narrationVisible && (isStudyPanelOpen("glossary") || fullScriptOpen || selectedGlossaryEntry)) || isStudyPanelOpen("notes") ? <div className="mx-auto mt-2 w-full max-w-xl space-y-2">
            {fullScriptOpen ? <NarrationFullScript transcript={narrationConfig?.transcript} glossary={narrationConfig?.glossary} wordTimings={narrationWordTimings} currentTime={narrationProgress.currentTime} duration={narrationProgress.duration} onClose={() => setFullScriptOpen(false)} onSelectTerm={(entry) => { setFullScriptOpen(false); setSelectedGlossaryEntry(entry); }} /> : null}
            {isStudyPanelOpen("glossary") ? <NarrationGlossaryPanel glossary={narrationConfig?.glossary} /> : null}
            {isStudyPanelOpen("notes") ? <section className="w-full rounded-2xl border-2 border-[var(--br-action)] bg-white p-3 shadow-[var(--br-shadow)]"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><NotebookPen size={15} className="text-[var(--br-action)]" /><p className="text-xs font-black uppercase tracking-[0.12em] text-[var(--br-action)]">Notes</p></div><span className={`text-[11px] font-bold transition-opacity duration-300 ${notesSaved ? "text-[var(--br-chart-secondary)] opacity-100" : "opacity-0"}`}>Saved</span></div><textarea key={slide.id} value={notesMap[slide.id] ?? ""} onChange={handleNotesChange} placeholder="Type your notes here… they save automatically." rows={5} className="mt-3 w-full resize-none rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2.5 text-base font-semibold leading-relaxed text-[var(--br-text)] placeholder:text-[var(--br-text-muted)] focus:border-[var(--br-action)] focus:outline-none focus:ring-2 focus:ring-[var(--br-action)]/15" /><p className="mt-1.5 text-[11px] font-semibold text-[var(--br-text-muted)]">{instantClass ? "Saved per slide on this device." : "Saved per slide."}</p></section> : null}
            {selectedGlossaryEntry ? <NarrationGlossaryWord entry={selectedGlossaryEntry} onClose={() => setSelectedGlossaryEntry(null)} /> : null}
          </div> : null}
      {/* ── Bottom navigation bar ── */}
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 rounded-[16px] border border-[var(--br-surface-strong)] bg-white/95 p-2 shadow-[var(--br-shadow)] backdrop-blur sm:gap-3 sm:p-3">
        {!practiceModuleMode ? <button
          type="button"
          onClick={() => move(-1)}
          disabled={index === 0 || (isLiveStudent && liveNavigationLocked) || !canOpenSlide(slides[index - 1])}
          className="inline-flex shrink-0 items-center gap-1 justify-self-start rounded-full border border-[var(--br-surface-strong)] px-2.5 py-1.5 text-xs font-bold text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)] disabled:opacity-35 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
        >
          <ChevronLeft size={14} className="shrink-0" /> Previous
        </button> : <span />}
        {!practiceModuleMode && template === "LAP" ? <div className="relative flex min-w-0 shrink items-center gap-1 justify-self-center rounded-full bg-[var(--br-canvas-elevated)] px-1.5 py-1 text-xs font-bold text-[var(--br-text-muted)] sm:gap-2 sm:px-2 sm:text-sm">
          {message ? <span className="hidden text-xs text-[var(--br-danger)] sm:inline">{message}</span> : null}
          <button
            ref={jumpButtonRef}
            type="button"
            onClick={() => {
              if (jumpOpen) {
                setJumpOpen(false);
                return;
              }
              const rect = jumpButtonRef.current?.getBoundingClientRect();
              if (rect) setJumpMenuPosition({ left: rect.left + rect.width / 2, bottom: window.innerHeight - rect.top + 8 });
              setJumpOpen(true);
            }}
            disabled={isLiveStudent && liveNavigationLocked}
            aria-expanded={jumpOpen}
            aria-label="Jump to slide"
            className="shrink-0 whitespace-nowrap rounded-full border border-[var(--br-surface-strong)] bg-surface px-2 py-1 text-xs font-extrabold text-[var(--br-dark-card)] outline-none transition hover:bg-[var(--br-canvas-elevated)] focus:border-[var(--br-chart-primary)]/50 focus:ring-2 focus:ring-[var(--br-chart-primary)]/15 sm:px-3 sm:py-1.5 sm:text-sm"
          >
            Slide {index + 1}
          </button>
          <span className="shrink-0 whitespace-nowrap text-[10px] text-[var(--br-text-muted)] sm:text-xs">of {slides.length}</span>
          {jumpOpen && jumpMenuPosition && typeof document !== "undefined" ? createPortal(
            <div role="group" aria-label="Choose a slide" style={{ left: jumpMenuPosition.left, bottom: jumpMenuPosition.bottom }} className="fixed z-[10000] max-h-[min(18rem,calc(100dvh-1.5rem))] w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-auto rounded-[18px] border border-[var(--br-surface-strong)] bg-surface p-1.5 text-left shadow-2xl">
              {slides.map((item, slideIndex) => (
                <button
                  key={item.phase_item_id ?? item.id}
                  type="button"
                  disabled={(isLiveStudent && liveNavigationLocked) || !canOpenSlide(item)}
                  aria-current={slideIndex === index ? "true" : undefined}
                  onClick={() => jumpTo(slideIndex)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                    slideIndex === index ? "bg-[var(--br-chart-primary)]/10 font-extrabold text-[var(--br-chart-primary)]" : "font-semibold text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"
                  }`}
                >
                  <span className="mr-2 text-xs font-semibold text-[var(--br-text-muted)]">{slideIndex + 1}</span>
                  {item.title}
                </button>
              ))}
            </div>, document.body
          ) : null}
        </div> : !practiceModuleMode ? <span className="justify-self-center text-xs font-bold text-[var(--br-text-muted)]">{index + 1} of {slides.length}</span> : null}
        {practiceModuleMode ? completed ? <button type="button" onClick={retakeLesson} className="col-start-3 inline-flex shrink-0 items-center gap-1 justify-self-end rounded-full bg-[var(--br-action)] px-3 py-2 text-xs font-extrabold text-on-dark"><RotateCcw size={13} />Practise again</button> : <button type="button" onClick={finish} disabled={isPending || reviewChecklistBlocked} className="col-start-3 shrink-0 justify-self-end rounded-full bg-[var(--br-action)] px-3 py-2 text-xs font-extrabold text-on-dark disabled:opacity-45">Complete module</button> : index === slides.length - 1 ? (
          completed ? <div className="col-start-3 flex shrink-0 items-center justify-self-end gap-1.5"><button type="button" onClick={reviewLesson} className="rounded-full border border-[var(--br-surface-strong)] bg-surface px-2.5 py-1.5 text-xs font-extrabold text-[var(--br-brand)] hover:bg-[var(--br-canvas-elevated)] sm:px-4 sm:py-2 sm:text-sm">Review</button><button type="button" onClick={retakeLesson} className="inline-flex items-center gap-1 rounded-full bg-[var(--br-action)] px-2.5 py-1.5 text-xs font-extrabold text-on-dark shadow-[var(--br-shadow)] hover:bg-[var(--br-action)] sm:px-4 sm:py-2 sm:text-sm"><RotateCcw size={13}/> Retake</button></div> : <button
            type="button"
            onClick={finish}
            disabled={isPending || reviewChecklistBlocked}
            title={reviewChecklistBlocked ? "Check every review item before completing the lesson" : undefined}
            className="col-start-3 shrink-0 justify-self-end whitespace-nowrap rounded-full bg-gradient-to-br from-[var(--br-action)] to-[var(--br-action)] px-2.5 py-1.5 text-xs font-extrabold text-on-dark shadow-[var(--br-shadow)] disabled:cursor-not-allowed disabled:opacity-45 sm:px-4 sm:py-2 sm:text-sm"
          >
            Complete<span className="hidden sm:inline"> lesson</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => move(1)}
                  disabled={isLiveStudent && liveNavigationLocked}
            className="col-start-3 inline-flex shrink-0 items-center gap-1 justify-self-end whitespace-nowrap rounded-full bg-[var(--br-chart-primary)] px-2.5 py-1.5 text-xs font-extrabold text-on-dark shadow-[var(--br-shadow)] transition hover:brightness-110 disabled:opacity-45 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm"
          >
            Next <ArrowRight size={14} className="shrink-0" />
          </button>
        )}
      </div>
      </div>
      </div>
      </div>
    </main>
  );
}
