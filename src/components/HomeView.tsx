import React from "react";
import {
  Flame,
  Trophy,
  ArrowRight,
  ExternalLink,
  Calendar as CalendarIcon,
  Gamepad2,
  ClipboardCheck,
  MessageCircle,
  CheckCircle2,
  Play,
  ShieldCheck,
} from "lucide-react";
import { AppState, CalendarActivity, NavSection } from "../types.ts";
import { LearnerAvatar, MountainSunriseHero } from "./Artwork.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { getLevelInfo } from "../utils/gamification.ts";
import { formatShortDate, getTodayIso, safeExternalUrl } from "../utils/url.ts";

interface HomeViewProps {
  state: AppState;
  onNavigate: (section: NavSection) => void;
  onCompleteActivity: (activityId: string) => void;
  onMarkLinkOpened: (activityId: string) => void;
}

export function HomeView({
  state,
  onNavigate,
  onCompleteActivity,
  onMarkLinkOpened,
}: HomeViewProps) {
  const today = getTodayIso();
  const level = getLevelInfo(state.xp);
  const completedCount = state.activities.filter((a) => a.completed).length;
  const totalCount = state.activities.length || 1;
  const overallPct = Math.round((completedCount / totalCount) * 100);

  const todayActivity: CalendarActivity | undefined =
    state.activities.find((a) => a.date === today) ||
    state.activities.find((a) => !a.completed) ||
    state.activities[0];

  const missedActivities = state.activities.filter((a) => a.date < today && !a.completed);
  const activeGoals = state.interpretation?.objectives.filter((o) => o.status === "active") || [];
  const firstName = state.profile.fullName ? state.profile.fullName.split(" ")[0] : "Explorer";

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  const openResource = (act: CalendarActivity) => {
    const safeUrl = safeExternalUrl(act.resourceUrl);
    onMarkLinkOpened(act.id);
    if (safeUrl) {
      window.open(safeUrl, "_blank", "noopener,noreferrer");
    } else {
      onNavigate("library");
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Mountain-Sunrise Greeting Hero */}
      <section className="relative rounded-3xl overflow-hidden text-white shadow-sm">
        <MountainSunriseHero className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0F1B4C]/90 via-[#1E2A78]/75 to-[#0F1B4C]/45" />

        <div className="relative z-10 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <LearnerAvatar avatarId={state.profile.avatarId} sizeClass="w-14 h-14" />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {greeting}, {firstName}
                </h1>
                <p className="text-sm text-blue-100/90 mt-0.5">
                  {state.programme
                    ? state.programme.title
                    : "Keep going. You are on the right path."}
                </p>
              </div>
            </div>
            {state.mode === "demo" && (
              <div className="text-xs font-medium text-[#FDE68A]">
                Demo Profile · Akash Joshi
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-2xl bg-white/14 backdrop-blur-md border border-white/20 p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#F59E0B]/25 flex items-center justify-center shrink-0">
                <Flame className="w-6 h-6 text-[#FDE047]" />
              </div>
              <div>
                <div className="text-xs text-blue-100/80 font-medium">Current Streak</div>
                <div className="font-mono tabular-nums font-bold text-xl">
                  {state.streakDays} Days
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/14 backdrop-blur-md border border-white/20 p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#3B4FE4]/40 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-[#FDE68A]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-blue-100/80 font-medium">Level {level.tier}</div>
                <div className="font-display font-bold text-lg truncate">{level.title}</div>
              </div>
            </div>

            <div className="rounded-2xl bg-white/14 backdrop-blur-md border border-white/20 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-blue-100/85 font-medium">Overall Progress</span>
                <span className="font-mono tabular-nums font-bold text-[#6EE7B7]">
                  {overallPct}%
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#34D399] transition-all duration-500"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
              <div className="text-[11px] text-blue-100/75 font-mono tabular-nums">
                {completedCount} of {state.activities.length} activities · {state.xp} XP
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Missed activities gentle recovery banner */}
      {missedActivities.length > 0 && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-[#78350F]">
            <span className="font-semibold">
              {missedActivities.length} missed {missedActivities.length === 1 ? "activity" : "activities"} ready to reschedule.
            </span>{" "}
            Your journey stays on track—redistribute them calmly without overloading your week.
          </div>
          <button
            onClick={() => onNavigate("calendar")}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Adaptive Reschedule
          </button>
        </div>
      )}

      {/* Main 2-column Bento grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Learning */}
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Today's Learning</h2>
              <button
                onClick={() => onNavigate("calendar")}
                className="text-xs font-semibold text-[#3B4FE4] hover:underline whitespace-nowrap cursor-pointer"
              >
                View Calendar →
              </button>
            </div>

            {todayActivity ? (
              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <div className="text-xs font-medium text-[#475569]">
                      {todayActivity.goalCategory} · {todayActivity.durationMinutes} min · {formatShortDate(todayActivity.date)}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0F172A]">
                      {todayActivity.topic}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {todayActivity.objective}
                    </p>
                  </div>
                  {todayActivity.resourceVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#059669]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Free & Verified</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                  <div className="text-xs text-[#475569] truncate max-w-xs">
                    Source: <span className="font-semibold text-[#0F172A]">{todayActivity.resourcePlatform}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openResource(todayActivity)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>Open Resource</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onCompleteActivity(todayActivity.id)}
                      className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        todayActivity.completed
                          ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]"
                          : "bg-[#10B981] hover:bg-[#059669] text-white"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{todayActivity.completed ? "Completed" : "Mark Complete"}</span>
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <ReportAiButton
                    feature="Today's Learning Plan"
                    reportedText={`${todayActivity.topic} — ${todayActivity.objective}`}
                    userName={state.profile.fullName || "Learner"}
                  />
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#F8FAFF] text-center space-y-3">
                <p className="text-sm text-[#475569]">No scheduled activities yet.</p>
                <button
                  onClick={() => onNavigate("goals")}
                  className="px-4 py-2 rounded-xl bg-[#3B4FE4] text-white text-xs font-semibold cursor-pointer"
                >
                  Create Your Roadmap
                </button>
              </div>
            )}
          </div>

          {/* Today's Challenge + Assessment shortcut */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-gradient-to-br from-[#0F1B4C] to-[#1E2A78] text-white p-6 flex flex-col justify-between gap-4 shadow-sm">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#FDE68A]">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Brain Arena</span>
                </div>
                <h3 className="font-display text-lg font-bold">
                  Solve Today's Mystery Challenge
                </h3>
                <p className="text-xs text-blue-100/80 leading-relaxed">
                  Practice deduction, strategy, and negotiation to earn XP and badges.
                </p>
              </div>
              <button
                onClick={() => onNavigate("arena")}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Play Challenge</span>
              </button>
            </div>

            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm p-6 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#3B4FE4]">
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Weekly Assessment</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  Real-Life Scenario Check
                </h3>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Apply this week's learning with transparent rubric scoring and actionable feedback.
                </p>
              </div>
              <button
                onClick={() => onNavigate("assessments")}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#DCE4FF] text-[#1E2A78] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Start Scenario</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right column: Active Goals, Calendar Preview & AI Coach */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Active Goals</h2>
              <button
                onClick={() => onNavigate("goals")}
                className="text-xs font-semibold text-[#3B4FE4] hover:underline cursor-pointer"
              >
                Manage →
              </button>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {activeGoals.length > 0 ? (
                activeGoals.map((g) => (
                  <div key={g.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="font-semibold text-sm text-[#0F172A]">{g.title}</div>
                    <div className="text-xs text-[#475569]">
                      {g.category} · {g.selectedFormats.length} formats · {g.suggestedLevel}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#475569]">Define your 3 ambitions inside My Goals.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Next Upcoming</h2>
              <CalendarIcon className="w-4 h-4 text-[#475569]" />
            </div>
            <div className="space-y-2.5">
              {state.activities
                .filter((a) => a.date >= today && !a.completed)
                .slice(0, 3)
                .map((act) => (
                  <button
                    key={act.id}
                    onClick={() => onNavigate("calendar")}
                    className="w-full text-left p-3 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F172A] truncate">
                        {act.topic}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {formatShortDate(act.date)} · {act.durationMinutes} min
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#3B4FE4] shrink-0" />
                  </button>
                ))}
            </div>
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-[#EEF2FF] to-[#E0E7FF] border border-[#C7D2FE] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E2A78]">
              <MessageCircle className="w-4 h-4" />
              <span>AI Personal Coach</span>
            </div>
            <p className="text-xs text-[#334155] leading-relaxed">
              Stuck on today's concept or want a harder scenario? Your coach remembers your goals, schedule, and weak skills.
            </p>
            <button
              onClick={() => onNavigate("coach")}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>Ask AI Coach</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
