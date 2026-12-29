import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  CalendarClock,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Gamepad2,
} from "lucide-react";
import { AppState, CalendarActivity, NavSection, ThemeMotif } from "../types.ts";
import { MonthlyThemeBanner } from "./Artwork.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import {
  addDaysIso,
  formatMonthYear,
  formatShortDate,
  getTodayIso,
  safeExternalUrl,
  shiftMonthKey,
} from "../utils/url.ts";
import { api } from "../utils/api.ts";

interface CalendarViewProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onCompleteActivity: (activityId: string) => void;
  onMarkLinkOpened: (activityId: string) => void;
  onNavigate: (section: NavSection) => void;
  onToast: (msg: string) => void;
}

type CalViewMode = "month" | "week" | "day" | "year";

export function CalendarView({
  state,
  onUpdate,
  onCompleteActivity,
  onMarkLinkOpened,
  onNavigate,
  onToast,
}: CalendarViewProps) {
  const today = getTodayIso();
  const [viewMode, setViewMode] = useState<CalViewMode>("month");
  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleNote, setRescheduleNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const monthTheme = useMemo(() => {
    const match = state.programme?.monthlyThemes.find((t) => t.monthKey === monthKey);
    if (match) return match;
    const sampleAct = state.activities.find((a) => a.date.startsWith(monthKey));
    const cat = (sampleAct?.goalCategory || "").toLowerCase();
    let motif: ThemeMotif = "leadership";
    if (cat.includes("market")) motif = "marketing";
    else if (cat.includes("psych")) motif = "psychology";
    else if (cat.includes("fin") || cat.includes("econ")) motif = "finance";
    else if (cat.includes("agri")) motif = "agriculture";
    else if (cat.includes("tech") || cat.includes("ai")) motif = "tech";
    else if (cat.includes("sci")) motif = "science";
    else if (cat.includes("human") || cat.includes("lang")) motif = "humanities";

    return {
      monthKey,
      monthLabel: formatMonthYear(monthKey),
      themeTitle: sampleAct ? `${sampleAct.goalCategory} Focus` : "Personal Growth Theme",
      focusSummary: sampleAct
        ? `Dynamic visual theme generated from your ${sampleAct.goalCategory.toLowerCase()} learning goals.`
        : "Your monthly calendar theme automatically reflects the goals scheduled in that month.",
      motif,
    };
  }, [monthKey, state.programme, state.activities]);

  const activitiesByDate = useMemo(() => {
    const map = new Map<string, CalendarActivity[]>();
    for (const act of state.activities) {
      const list = map.get(act.date) || [];
      list.push(act);
      map.set(act.date, list);
    }
    return map;
  }, [state.activities]);

  const selectedActivities = activitiesByDate.get(selectedDate) || [];
  const missedActivities = state.activities.filter((a) => a.date < today && !a.completed);

  // Build month calendar grid (Monday-first)
  const calendarDays = useMemo(() => {
    const [y, m] = monthKey.split("-").map(Number);
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const weekday = (firstDay.getUTCDay() + 6) % 7; // Mon=0..Sun=6
    const cells: Array<{ date: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < weekday; i++) cells.push({ date: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ date: dateStr, dayNum: d });
    }
    return cells;
  }, [monthKey]);

  const weekDates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDaysIso(selectedDate, i - 2));
  }, [selectedDate]);

  const yearMonths = useMemo(() => {
    const yr = monthKey.slice(0, 4);
    return Array.from({ length: 12 }, (_, i) => `${yr}-${String(i + 1).padStart(2, "0")}`);
  }, [monthKey]);

  const handleManualMove = (actId: string, newDate: string) => {
    if (!newDate) return;
    onUpdate((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === actId
          ? {
              ...a,
              date: newDate,
              rescheduleHistory: [
                ...a.rescheduleHistory,
                {
                  from: a.date,
                  to: newDate,
                  reason: "Manual reschedule",
                  at: new Date().toISOString(),
                },
              ],
            }
          : a
      ),
    }));
    setSelectedDate(newDate);
    onToast(`Moved activity to ${formatShortDate(newDate)}.`);
  };

  const handleNotesChange = (actId: string, notes: string) => {
    onUpdate((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === actId ? { ...a, notes } : a)),
    }));
  };

  const handleAdaptiveReschedule = async () => {
    if (missedActivities.length === 0) return;
    setRescheduling(true);
    setError(null);
    setRescheduleNote(null);
    try {
      const upcomingDates = Array.from({ length: 14 }, (_, i) => addDaysIso(today, i));
      const result = await api.adaptiveReschedule<{
        encouragement: string;
        strategySummary: string;
        assignments: Array<{ activityId: string; newDate: string; reason: string }>;
      }>({
        missedActivities: missedActivities
          .map((m) => `${m.id}: "${m.topic}" (${m.durationMinutes}m, originally ${m.date})`)
          .join("\n"),
        upcomingDates: upcomingDates.join(", "),
        dailyMinutes: state.profile.dailyMinutes,
      });

      const assignmentMap = new Map(
        (result.assignments || []).map((asg) => [asg.activityId, asg])
      );

      onUpdate((prev) => ({
        ...prev,
        activities: prev.activities.map((act) => {
          const hit = assignmentMap.get(act.id);
          if (!hit) return act;
          return {
            ...act,
            date: hit.newDate,
            rescheduleHistory: [
              ...act.rescheduleHistory,
              {
                from: act.date,
                to: hit.newDate,
                reason: hit.reason || "Adaptive AI reschedule",
                at: new Date().toISOString(),
              },
            ],
          };
        }),
      }));

      setRescheduleNote(`${result.encouragement} ${result.strategySummary}`);
      onToast("Missed activities rescheduled gently across upcoming days.");
    } catch (err) {
      setError((err as Error).message || "Could not reschedule automatically.");
    } finally {
      setRescheduling(false);
    }
  };

  const openActivityResource = (act: CalendarActivity) => {
    onMarkLinkOpened(act.id);
    const safeUrl = safeExternalUrl(act.resourceUrl);
    if (safeUrl) {
      window.open(safeUrl, "_blank", "noopener,noreferrer");
    } else {
      onNavigate("library");
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header + View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Your Learning Calendar
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Dynamic monthly themes shaped by your actual goals. Click any date to learn, play, or reschedule.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl">
          {(["day", "week", "month", "year"] as CalViewMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === m ? "bg-[#3B4FE4] text-white" : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic monthly theme header */}
      <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm overflow-hidden">
        <div className="relative">
          <MonthlyThemeBanner motif={monthTheme.motif} className="h-32 sm:h-40 w-full" />
          <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/55 to-transparent flex items-center justify-between px-6 sm:px-8">
            <div className="max-w-lg space-y-1">
              <div className="text-xs font-semibold text-[#3B4FE4]">
                {monthTheme.monthLabel} · Dynamic Theme
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                {monthTheme.themeTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#334155] hidden sm:block">
                {monthTheme.focusSummary}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setMonthKey(shiftMonthKey(monthKey, -1))}
                className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMonthKey(shiftMonthKey(monthKey, 1))}
                className="w-10 h-10 rounded-xl bg-white/90 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Adaptive Scheduler Bar */}
      {(missedActivities.length > 0 || rescheduleNote || error) && (
        <div className="space-y-3">
          {missedActivities.length > 0 && (
            <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-[#78350F]">
                <CalendarClock className="w-5 h-5 text-[#D97706] shrink-0" />
                <span>
                  <span className="font-semibold">{missedActivities.length} missed</span>{" "}
                  {missedActivities.length === 1 ? "activity" : "activities"} — redistribute calmly without failing your programme.
                </span>
              </div>
              <button
                disabled={rescheduling}
                onClick={handleAdaptiveReschedule}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {rescheduling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>AI Reschedule Missed</span>
              </button>
            </div>
          )}
          {rescheduleNote && (
            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 space-y-2 text-sm text-[#065F46]">
              <p>{rescheduleNote}</p>
              <div className="flex justify-end">
                <ReportAiButton
                  feature="Adaptive Reschedule Plan"
                  reportedText={rescheduleNote}
                  userName={state.profile.fullName || "Learner"}
                  onToast={onToast}
                />
              </div>
            </div>
          )}
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-2 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Calendar Surface + Selected Day Drawer */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 sm:p-6">
          {viewMode === "month" && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#64748B] mb-2">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell.date) {
                    return <div key={`empty-${idx}`} className="aspect-square" />;
                  }
                  const acts = activitiesByDate.get(cell.date) || [];
                  const isSelected = cell.date === selectedDate;
                  const isToday = cell.date === today;
                  const allDone = acts.length > 0 && acts.every((a) => a.completed);
                  const hasMissed = acts.some((a) => cell.date! < today && !a.completed);

                  return (
                    <button
                      key={cell.date}
                      onClick={() => setSelectedDate(cell.date!)}
                      className={`aspect-square rounded-2xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer font-mono tabular-nums text-sm relative ${
                        isSelected
                          ? "bg-[#3B4FE4] text-white font-bold shadow-sm"
                          : isToday
                          ? "bg-[#ECFDF5] text-[#059669] border border-[#10B981] font-bold"
                          : "bg-[#F8FAFF] hover:bg-[#EEF2FF] text-[#0F172A]"
                      }`}
                    >
                      <span>{cell.dayNum}</span>
                      {acts.length > 0 && (
                        <span
                          className={`text-[10px] leading-none font-sans font-semibold ${
                            isSelected
                              ? "text-[#FDE68A]"
                              : allDone
                              ? "text-[#059669]"
                              : hasMissed
                              ? "text-[#D97706]"
                              : "text-[#3B4FE4]"
                          }`}
                        >
                          {acts.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === "week" && (
            <div className="space-y-2.5">
              {weekDates.map((d) => {
                const acts = activitiesByDate.get(d) || [];
                const active = d === selectedDate;
                return (
                  <button
                    key={d}
                    onClick={() => setSelectedDate(d)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? "bg-[#EEF2FF] border-[#3B4FE4]"
                        : "bg-[#F8FAFF] border-[#E2E8F0] hover:bg-[#EEF2FF]/60"
                    }`}
                  >
                    <div>
                      <div className="font-mono tabular-nums text-xs font-semibold text-[#3B4FE4]">
                        {formatShortDate(d)} {d === today ? "· Today" : ""}
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A] mt-0.5">
                        {acts.length > 0 ? acts.map((a) => a.topic).join(", ") : "Rest / flexible review day"}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#475569] shrink-0">
                      {acts.length} {acts.length === 1 ? "task" : "tasks"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === "day" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setSelectedDate(addDaysIso(selectedDate, -1))}
                  className="px-3 py-1.5 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  ← Previous Day
                </button>
                <span className="font-mono tabular-nums text-sm font-bold text-[#0F172A]">
                  {formatShortDate(selectedDate)}
                </span>
                <button
                  onClick={() => setSelectedDate(addDaysIso(selectedDate, 1))}
                  className="px-3 py-1.5 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  Next Day →
                </button>
              </div>
              <p className="text-sm text-[#475569]">
                Showing full focus details for {formatShortDate(selectedDate)} on the right panel.
              </p>
            </div>
          )}

          {viewMode === "year" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {yearMonths.map((mk) => {
                const count = state.activities.filter((a) => a.date.startsWith(mk)).length;
                const done = state.activities.filter((a) => a.date.startsWith(mk) && a.completed).length;
                const theme = state.programme?.monthlyThemes.find((t) => t.monthKey === mk);
                return (
                  <button
                    key={mk}
                    onClick={() => {
                      setMonthKey(mk);
                      setViewMode("month");
                    }}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      mk === monthKey
                        ? "bg-[#EEF2FF] border-[#3B4FE4]"
                        : "bg-[#F8FAFF] border-[#E2E8F0] hover:border-[#3B4FE4]/40"
                    }`}
                  >
                    <div className="font-display font-bold text-sm text-[#0F172A]">
                      {formatMonthYear(mk).split(" ")[0]}
                    </div>
                    <div className="text-xs text-[#475569] mt-0.5 truncate">
                      {theme ? theme.themeTitle : "Adaptive Focus"}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#059669] mt-2">
                      {done}/{count} completed
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Date Activity Details */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {formatShortDate(selectedDate)}
              </h3>
              <span className="text-xs font-mono tabular-nums text-[#475569]">
                {selectedActivities.length} scheduled
              </span>
            </div>

            {selectedActivities.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#F8FAFF] text-center space-y-2">
                <p className="text-sm font-medium text-[#334155]">No learning activity on this date.</p>
                <p className="text-xs text-[#64748B]">
                  Use this day for rest, revision, or a quick Brain Arena puzzle.
                </p>
                <button
                  onClick={() => onNavigate("arena")}
                  className="mt-2 px-4 py-2 rounded-xl bg-[#3B4FE4] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Brain Arena
                </button>
              </div>
            ) : (
              selectedActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-[#475569] font-medium">
                        {act.goalCategory} · {act.durationMinutes} min · {act.format}
                      </div>
                      <h4 className="font-display font-bold text-[#0F172A] text-base mt-0.5">
                        {act.topic}
                      </h4>
                    </div>
                    {act.resourceVerified && (
                      <span title="Verified free resource" className="shrink-0 mt-1">
                        <ShieldCheck className="w-4 h-4 text-[#059669]" />
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">{act.objective}</p>

                  {act.keyConcepts.length > 0 && (
                    <div className="text-xs text-[#475569]">
                      <span className="font-semibold text-[#0F172A]">Key concepts:</span>{" "}
                      {act.keyConcepts.join(" · ")}
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] text-xs space-y-1">
                    <div className="font-semibold text-[#0F172A]">Practical exercise</div>
                    <p className="text-[#475569]">{act.practicalExercise}</p>
                  </div>

                  <div className="text-[11px] text-[#475569] flex items-center justify-between gap-2">
                    <span>
                      Link opened: <strong>{act.linkOpened ? "Yes" : "No"}</strong> · Status:{" "}
                      <strong>{act.completed ? "Completed" : "Pending"}</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openActivityResource(act)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Open Resource</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    {act.isChallengeDay && (
                      <button
                        onClick={() => onNavigate("arena")}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>Launch Challenge</span>
                      </button>
                    )}

                    <button
                      onClick={() => onCompleteActivity(act.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        act.completed
                          ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                          : "bg-[#10B981] hover:bg-[#059669] text-white"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{act.completed ? "Completed" : "Mark Complete"}</span>
                    </button>
                  </div>

                  {/* Personal notes */}
                  <label className="block pt-1 space-y-1">
                    <span className="text-[11px] font-semibold text-[#475569]">Personal notes</span>
                    <textarea
                      rows={2}
                      value={act.notes}
                      onChange={(e) => handleNotesChange(act.id, e.target.value)}
                      placeholder="Write your takeaway or reflection..."
                      className="w-full p-2.5 rounded-xl bg-white border border-[#DCE3F5] text-xs focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                    />
                  </label>

                  {/* Manual reschedule date picker */}
                  <label className="flex items-center justify-between gap-2 pt-1 text-xs text-[#475569]">
                    <span>Reschedule date:</span>
                    <input
                      type="date"
                      value={act.date}
                      onChange={(e) => handleManualMove(act.id, e.target.value)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE3F5] font-mono text-xs text-[#0F172A]"
                    />
                  </label>

                  {act.rescheduleHistory.length > 0 && (
                    <div className="text-[11px] text-[#64748B] pt-1 border-t border-[#E2E8F0]">
                      Original date: {formatShortDate(act.originalDate)} · Rescheduled {act.rescheduleHistory.length}×
                    </div>
                  )}
                  <div className="flex justify-end pt-1">
                    <ReportAiButton
                      feature="Calendar Learning Plan"
                      reportedText={`${act.topic} — ${act.objective}\nExercise: ${act.practicalExercise}`}
                      userName={state.profile.fullName || "Learner"}
                      onToast={onToast}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
