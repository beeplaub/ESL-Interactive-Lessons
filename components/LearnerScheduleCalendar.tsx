"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarCheck2, CalendarDays, CheckSquare, ChevronLeft, ChevronRight, ClipboardList, Clock3, Layers3, Radio, Video } from "lucide-react";
import { addDateKeyDays, dateKeyInScheduleTimeZone, monthKeyForDate, shiftMonthKey, type ScheduleEvent, type ScheduleEventType, SCHEDULE_TIME_ZONE } from "@/lib/schedule";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const filterOptions: Array<{ value: "ALL" | ScheduleEventType; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ASSIGNMENT", label: "Assignments" },
  { value: "LIVE_CLASS", label: "Live classes" },
  { value: "TASK", label: "Tasks" },
];
const homeFilterOptions: Array<{ value: "ALL" | ScheduleEventType; label: string; icon?: typeof Video }> = [
  { value: "ALL", label: "All" },
  { value: "LIVE_CLASS", label: "Live classes", icon: Video },
  { value: "ASSIGNMENT", label: "Assignments", icon: Layers3 },
  { value: "TASK", label: "My tasks", icon: CheckSquare },
];

function eventTypeLabel(type: ScheduleEventType) {
  if (type === "LIVE_CLASS") return "Live class";
  if (type === "ASSIGNMENT") return "Assignment";
  return "Task";
}

function eventIcon(type: ScheduleEventType) {
  if (type === "LIVE_CLASS") return <Radio size={16} />;
  if (type === "ASSIGNMENT") return <ClipboardList size={16} />;
  return <CalendarDays size={16} />;
}

function eventTone(type: ScheduleEventType) {
  if (type === "LIVE_CLASS") return "bg-[var(--br-brand-soft)] text-[var(--br-brand)]";
  if (type === "ASSIGNMENT") return "bg-[var(--br-action)]/10 text-[var(--br-action-strong)]";
  return "bg-[color-mix(in_srgb,var(--br-success)_12%,var(--br-surface))] text-[var(--br-chart-secondary)]";
}

function formatMonth(monthKey: string) {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: SCHEDULE_TIME_ZONE })
    .format(new Date(`${monthKey}-15T12:00:00+06:00`));
}

function formatSelectedDate(dateKey: string, todayKey: string) {
  if (dateKey === todayKey) return "Today’s Agenda";
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: SCHEDULE_TIME_ZONE })
    .format(new Date(`${dateKey}T12:00:00+06:00`));
}

function formatAgendaDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: SCHEDULE_TIME_ZONE })
    .format(new Date(`${dateKey}T12:00:00+06:00`));
}

function formatEventTime(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: SCHEDULE_TIME_ZONE })
    .format(new Date(value));
}

function formatHomeEventDate(value: string, type: ScheduleEventType, todayKey: string) {
  const dateKey = dateKeyInScheduleTimeZone(value);
  const tomorrowKey = addDateKeyDays(todayKey, 1);
  const yesterdayKey = addDateKeyDays(todayKey, -1);
  const dayLabel = dateKey === todayKey
    ? "today"
    : dateKey === tomorrowKey
      ? "tomorrow"
      : dateKey === yesterdayKey
        ? "yesterday"
        : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: SCHEDULE_TIME_ZONE })
            .format(new Date(`${dateKey}T12:00:00+06:00`));

  if (type === "LIVE_CLASS") {
    const day = dateKey === todayKey ? "Today" : dateKey === tomorrowKey ? "Tomorrow" : new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: SCHEDULE_TIME_ZONE }).format(new Date(value));
    return `${day} · ${formatEventTime(value)}`;
  }

  return dateKey < todayKey ? `Overdue · Due ${dayLabel}` : `Due ${dayLabel}`;
}

function homeActionLabel(type: ScheduleEventType) {
  if (type === "LIVE_CLASS") return "Join";
  if (type === "ASSIGNMENT") return "Open";
  return "Continue";
}

function HomeScheduleIcon({ type, size = 14 }: { type: ScheduleEventType; size?: number }) {
  if (type === "LIVE_CLASS") return <Video size={size} />;
  if (type === "ASSIGNMENT") return <Layers3 size={size} />;
  return <CheckSquare size={size} />;
}

export function LearnerScheduleCalendar({
  events,
  todayKey,
  monthKey,
  mode,
}: {
  events: ScheduleEvent[];
  todayKey: string;
  monthKey: string;
  mode: "home" | "page";
}) {
  const initialSelectedDate = mode === "home" || monthKeyForDate(todayKey) === monthKey ? todayKey : `${monthKey}-01`;
  const [selectedDate, setSelectedDate] = useState(mode === "page" ? "ALL_DATES" : initialSelectedDate);
  const [filter, setFilter] = useState<"ALL" | ScheduleEventType>("ALL");
  const [displayMonthKey, setDisplayMonthKey] = useState(monthKey);
  const [, startMonthNavigation] = useTransition();
  const router = useRouter();
  useEffect(() => setDisplayMonthKey(monthKey), [monthKey]);
  const dateEvents = useMemo(() => {
    const byDate = new Map<string, ScheduleEvent[]>();
    for (const event of events) {
      const dateKey = dateKeyInScheduleTimeZone(event.startsAt);
      byDate.set(dateKey, [...(byDate.get(dateKey) ?? []), event]);
    }
    for (const rows of byDate.values()) rows.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    return byDate;
  }, [events]);
  const [year, month] = displayMonthKey.split("-").map(Number);
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const offset = (firstDay.getUTCDay() + 6) % 7;
  const firstCell = addDateKeyDays(`${displayMonthKey}-01`, -offset);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const calendarLength = mode === "home" && offset + daysInMonth <= 35 ? 35 : 42;
  const calendarDays = Array.from({ length: calendarLength }, (_, index) => addDateKeyDays(firstCell, index));
  const monthDataReady = mode === "home" || displayMonthKey === monthKey;
  const visibleEvents = useMemo(() => events
    .filter(() => monthDataReady)
    .filter((event) => filter === "ALL" || event.type === filter)
    .filter((event) => mode === "home" || selectedDate === "ALL_DATES" || dateKeyInScheduleTimeZone(event.startsAt) === selectedDate)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()), [events, filter, mode, monthDataReady, selectedDate]);
  const visibleDateGroups = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const event of visibleEvents) {
      const dateKey = dateKeyInScheduleTimeZone(event.startsAt);
      groups.set(dateKey, [...(groups.get(dateKey) ?? []), event]);
    }
    return [...groups.entries()];
  }, [visibleEvents]);
  const previousMonth = shiftMonthKey(displayMonthKey, -1);
  const nextMonth = shiftMonthKey(displayMonthKey, 1);
  function navigateMonth(targetMonth: string) {
    setDisplayMonthKey(targetMonth);
    setSelectedDate("ALL_DATES");
    startMonthNavigation(() => router.push(`/calendar?month=${targetMonth}`));
  }

  if (mode === "home") {
    const homeEvents = visibleEvents.slice(0, 3);
    const emptyCopy = filter === "ALL"
      ? "Nothing lined up right now"
      : `No ${filter === "LIVE_CLASS" ? "live classes" : filter === "ASSIGNMENT" ? "assignments" : "tasks"} lined up right now`;

    return (
      <section className="min-w-0 p-5 md:p-6" aria-label="Coming up" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-5 text-[var(--br-dark-card)]">Coming up</h2>
            <p className="mt-0.5 text-[13px] leading-5 text-[var(--br-text-muted)]">Classes, assignments and your own tasks</p>
          </div>
          <Link href="/calendar" className="shrink-0 pt-0.5 text-[13px] font-semibold text-[var(--br-chart-primary)] hover:underline">View all</Link>
        </div>

        <div className="mt-4 flex min-w-0 flex-nowrap items-center justify-between gap-1 overflow-hidden border-b border-[var(--br-border)] pb-3 md:justify-start md:gap-2" aria-label="Filter upcoming items">
          {homeFilterOptions.map((option) => {
            const Icon = option.icon;
            const selected = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                aria-pressed={selected}
                className={`inline-flex h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-1.5 text-[10px] font-semibold transition-colors max-[360px]:gap-0.5 max-[360px]:px-1 max-[360px]:text-[9px] md:h-9 md:gap-2 md:px-3 md:text-[13px] ${selected ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)] text-on-dark" : "border-[var(--br-border-strong)] bg-[var(--br-surface)] text-[var(--br-dark-card)] hover:border-[var(--br-chart-primary)] hover:text-[var(--br-chart-primary)]"}`}
              >
                {Icon ? <Icon className={`${selected ? "" : "text-[var(--br-chart-primary)]"} size-3 max-[360px]:size-2.5 md:size-[15px]`} size={15} strokeWidth={1.8} /> : null}
                {option.label}
              </button>
            );
          })}
        </div>

        {homeEvents.length ? (
          <div className="pt-1">
            {homeEvents.map((event, index) => {
              const dateLabel = formatHomeEventDate(event.startsAt, event.type, todayKey);
              return (
                <Link
                  key={event.id}
                  href={event.href}
                  className={`group block py-3 transition-colors hover:bg-[var(--br-surface-muted)]/60 ${index < homeEvents.length - 1 ? "border-b border-[var(--br-border)]" : ""}`}
                >
                  <span className="hidden min-w-0 grid-cols-[148px_112px_minmax(0,1fr)_auto] items-center lg:grid">
                    <span className="min-w-0 truncate border-r border-[var(--br-border)] pr-2.5 text-[13px] font-medium text-[var(--br-text-muted)]">{dateLabel}</span>
                    <span className="flex min-w-0 items-center border-r border-[var(--br-border)] px-2.5">
                      <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--br-brand-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--br-chart-primary)]">
                        <HomeScheduleIcon type={event.type} size={13} />{eventTypeLabel(event.type)}
                      </span>
                    </span>
                    <span className="min-w-0 truncate border-r border-[var(--br-border)] px-2.5 text-left text-[14px] font-semibold text-[var(--br-dark-card)] group-hover:text-[var(--br-chart-primary)]">{event.title}</span>
                    <span className={`justify-self-end pl-2.5 text-[13px] font-semibold ${event.type === "LIVE_CLASS" ? "rounded-lg bg-[var(--br-action)] px-3 py-1.5 text-on-dark" : "text-[var(--br-chart-primary)]"}`}>{homeActionLabel(event.type)}</span>
                  </span>
                  <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 lg:hidden">
                    <span className="truncate text-[12px] font-medium text-[var(--br-text-muted)]">{dateLabel}</span>
                    <span className={`row-span-2 self-center text-[13px] font-semibold ${event.type === "LIVE_CLASS" ? "rounded-lg bg-[var(--br-action)] px-3 py-1.5 text-on-dark" : "text-[var(--br-chart-primary)]"}`}>{homeActionLabel(event.type)}</span>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--br-brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--br-chart-primary)]"><HomeScheduleIcon type={event.type} size={12} />{eventTypeLabel(event.type)}</span>
                      <span className="truncate text-[13px] font-semibold text-[var(--br-dark-card)] group-hover:text-[var(--br-chart-primary)]">{event.title}</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center px-3 pb-1 pt-5 text-center sm:pt-6">
            <CalendarCheck2 className="size-9 text-[var(--br-border-strong)]" strokeWidth={1.5} aria-hidden="true" />
            <h3 className="mt-2 text-[15px] font-bold leading-5 text-[var(--br-dark-card)]">{emptyCopy}</h3>
            <p className="mt-1 text-[13px] leading-5 text-[var(--br-text-muted)]">Your next class, assignment or task will appear here.</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[13px] font-semibold text-[var(--br-chart-primary)]">
              <Link href="/live-classes" className="inline-flex items-center gap-1 hover:underline">Browse classes <ArrowRight size={14} /></Link>
              <span className="hidden h-5 w-px bg-[var(--br-border-strong)] sm:block" aria-hidden="true" />
              <Link href="/assignments" className="inline-flex items-center gap-1 hover:underline">View assignments <ArrowRight size={14} /></Link>
              <span className="hidden h-5 w-px bg-[var(--br-border-strong)] sm:block" aria-hidden="true" />
              <Link href="/tasks/planner" className="inline-flex items-center gap-1 hover:underline">Plan a task <ArrowRight size={14} /></Link>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className={`grid min-w-0 gap-5 ${mode === "page" ? "lg:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)]" : "md:grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)]"}`}>
      <section aria-label="Choose a date" className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          {mode === "page" ? <button type="button" onClick={() => navigateMonth(previousMonth)} aria-label="Previous month" className="grid size-9 place-items-center rounded-xl border border-[var(--br-border)] text-[var(--br-text-muted)] hover:bg-[var(--br-surface-muted)]"><ChevronLeft size={17} /></button> : null}
            <h2 className="flex-1 text-center text-sm font-extrabold text-[var(--br-text)]">{formatMonth(displayMonthKey)}</h2>
          {mode === "page" ? <button type="button" onClick={() => navigateMonth(nextMonth)} aria-label="Next month" className="grid size-9 place-items-center rounded-xl border border-[var(--br-border)] text-[var(--br-text-muted)] hover:bg-[var(--br-surface-muted)]"><ChevronRight size={17} /></button> : <span className="size-9" aria-hidden="true" />}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--br-text-muted)]">
          {weekdayLabels.map((label) => <span key={label} className="py-1">{label}</span>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {calendarDays.map((dateKey) => {
            const inMonth = monthKeyForDate(dateKey) === displayMonthKey;
            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedDate;
            const count = dateEvents.get(dateKey)?.length ?? 0;
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => inMonth && setSelectedDate(dateKey)}
                disabled={!inMonth}
                aria-pressed={isSelected}
                aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: SCHEDULE_TIME_ZONE }).format(new Date(`${dateKey}T12:00:00+06:00`))}${count ? `, ${count} events` : ""}`}
                className={`relative grid aspect-square min-h-9 place-items-center rounded-xl text-xs font-semibold transition ${isSelected ? "bg-[var(--br-action)] text-on-dark" : isToday ? "border border-[var(--br-action)] text-[var(--br-action-strong)]" : inMonth ? "text-[var(--br-text)] hover:bg-[var(--br-surface-muted)]" : "cursor-default text-[var(--br-text-muted)]/35"}`}
              >
                {Number(dateKey.slice(-2))}
                {count ? <span className={`absolute bottom-1 size-1 rounded-full ${isSelected ? "bg-white" : "bg-[var(--br-action)]"}`} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="min-w-0 border-t border-[var(--br-border)] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-extrabold text-[var(--br-text)]">{mode === "page" && selectedDate === "ALL_DATES" ? "All events this month" : formatSelectedDate(selectedDate, todayKey)}</h2>
            <p className="mt-0.5 text-xs text-[var(--br-text-muted)]">{visibleEvents.length} {visibleEvents.length === 1 ? "item" : "items"}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter calendar events">
            <button type="button" onClick={() => setSelectedDate("ALL_DATES")} aria-pressed={selectedDate === "ALL_DATES"} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${selectedDate === "ALL_DATES" ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)] text-on-dark" : "border-[var(--br-border)] bg-[var(--br-surface)] text-[var(--br-text-muted)] hover:border-[var(--br-chart-primary)]"}`}>
              All dates
            </button>
            {filterOptions.map((option) => (
              <button key={option.value} type="button" onClick={() => setFilter(option.value)} aria-pressed={filter === option.value} className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${filter === option.value ? "border-[var(--br-brand)] bg-[var(--br-brand)] text-on-dark" : "border-[var(--br-border)] bg-[var(--br-surface)] text-[var(--br-text-muted)] hover:border-[var(--br-brand)]"}`}>
                {option.label}
              </button>
            ))}
        </div>

        <div className="mt-4 max-h-[34rem] space-y-4 overflow-y-auto pr-1">
          {(mode === "page" && selectedDate === "ALL_DATES" ? visibleDateGroups : [[selectedDate, visibleEvents] as [string, ScheduleEvent[]]]).map(([dateKey, rows]) => (
            <div key={dateKey} className="space-y-2">
              {mode === "page" && selectedDate === "ALL_DATES" ? <h3 className="sticky top-0 z-10 bg-[var(--br-surface)] py-1 text-xs font-extrabold text-[var(--br-text-muted)]">{formatAgendaDate(dateKey)}</h3> : null}
              {rows.map((event) => (
                <Link key={event.id} href={event.href} className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--br-border)] p-3 transition hover:border-[var(--br-brand)]/40 hover:bg-[var(--br-surface-muted)]">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${eventTone(event.type)}`}>{eventIcon(event.type)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-[var(--br-text)]">{event.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-[var(--br-text-muted)]">
                      <span>{eventTypeLabel(event.type)}</span>
                      {event.detail ? <span>· {event.detail}</span> : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--br-brand)]"><Clock3 size={13} />{formatEventTime(event.startsAt)}</span>
                </Link>
              ))}
            </div>
          ))}
          {!visibleEvents.length ? <div className="grid min-h-28 place-items-center rounded-xl border border-dashed border-[var(--br-border)] px-4 text-center text-sm text-[var(--br-text-muted)]">{!monthDataReady ? "Loading this month…" : selectedDate === "ALL_DATES" ? "Nothing scheduled this month." : "Nothing scheduled for this day."}</div> : null}
        </div>
      </section>
    </div>
  );
}
