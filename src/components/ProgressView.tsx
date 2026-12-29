import React, { useState } from "react";
import {
  Trophy,
  BookOpen,
  Star,
  Flame,
  Printer,
  Sparkles,
  Loader2,
  AlertCircle,
  Shield,
  Brain,
  Compass,
} from "lucide-react";
import { AppState, ReportInsights } from "../types.ts";
import { ProgressRing, SkillGrowthBars, VerticalGrowthChart } from "./VisualCharts.tsx";
import { ALL_BADGES } from "../data/initialChallenges.ts";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";
import { formatMonthYear, getTodayIso } from "../utils/url.ts";

interface ProgressViewProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onToast: (msg: string) => void;
}

type ProgressTab = "overview" | "skills" | "reports";

export function ProgressView({ state, onUpdate, onToast }: ProgressViewProps) {
  const [tab, setTab] = useState<ProgressTab>("overview");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const completedActivities = state.activities.filter((a) => a.completed).length;
  const totalActivities = Math.max(1, state.activities.length);
  const completionPct = Math.round((completedActivities / totalActivities) * 100);
  const periodLabel = formatMonthYear(getTodayIso().slice(0, 7));

  const skillEntries = Object.entries(state.skillScores).map(([name, score]) => ({
    name,
    score,
  }));

  const weeklyTrend = [
    { label: "W1", value: Math.max(30, completionPct - 28) },
    { label: "W2", value: Math.max(40, completionPct - 18) },
    { label: "W3", value: Math.max(48, completionPct - 10) },
    { label: "W4", value: Math.max(52, completionPct - 4) },
    { label: "Now", value: Math.max(55, completionPct) },
  ];

  const handleGenerateInsights = async () => {
    setGenerating(true);
    setError(null);
    try {
      const avgAssessment =
        state.assessmentAttempts.length > 0
          ? Math.round(
              state.assessmentAttempts.reduce((sum, a) => sum + a.evaluation.overallScore, 0) /
                state.assessmentAttempts.length
            )
          : 0;
      const statsSummary = `Completed ${completedActivities}/${state.activities.length} activities (${completionPct}%), ${state.challengeAttempts.length} Brain Arena challenges, ${state.assessmentAttempts.length} practical assessments (avg ${avgAssessment}%), streak ${state.streakDays} days, XP ${state.xp}. Skills: ${skillEntries.map((s) => `${s.name} ${s.score}%`).join(", ")}. Active goals: ${state.interpretation?.objectives.map((o) => o.title).join(", ") || "General development"}.`;

      const res = await api.generateReportInsights<Omit<ReportInsights, "periodLabel" | "generatedAt">>({
        periodLabel,
        statsSummary,
      });

      const saved: ReportInsights = {
        ...res,
        periodLabel,
        generatedAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({ ...prev, savedReportInsights: saved }));
      onToast("Monthly development report insights generated!");
    } catch (err) {
      setError((err as Error).message || "Could not generate report insights.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const BadgeIcon = ({ icon }: { icon: string }) => {
    if (icon === "flame") return <Flame className="w-5 h-5 text-[#F59E0B]" />;
    if (icon === "trophy") return <Trophy className="w-5 h-5 text-[#F59E0B]" />;
    if (icon === "brain") return <Brain className="w-5 h-5 text-[#3B4FE4]" />;
    if (icon === "shield") return <Shield className="w-5 h-5 text-[#10B981]" />;
    if (icon === "book") return <BookOpen className="w-5 h-5 text-[#0EA5E9]" />;
    if (icon === "compass") return <Compass className="w-5 h-5 text-[#6366F1]" />;
    return <Star className="w-5 h-5 text-[#FBBF24]" />;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Your Progress
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Track consistency, demonstrated skills, achievements, and monthly/annual development reports.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8F0] rounded-xl">
          {(["overview", "skills", "reports"] as ProgressTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                tab === t ? "bg-[#3B4FE4] text-white" : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 flex flex-col items-center justify-center text-center gap-4">
              <ProgressRing percentage={completionPct} size={160} strokeWidth={15} label="Learning Progress" />
              <div className="text-sm text-[#475569]">
                <span className="font-semibold text-[#0F172A]">{completedActivities}</span> of{" "}
                <span className="font-semibold text-[#0F172A]">{state.activities.length}</span> scheduled activities completed
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6 text-[#D97706]" />
                </div>
                <div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {state.challengeAttempts.length}
                  </div>
                  <div className="text-xs text-[#475569]">Challenges</div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] flex items-center justify-center shrink-0">
                  <BookOpen className="w-6 h-6 text-[#2563EB]" />
                </div>
                <div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {completedActivities}
                  </div>
                  <div className="text-xs text-[#475569]">Activities</div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] flex items-center justify-center shrink-0">
                  <Star className="w-6 h-6 text-[#7C3AED]" />
                </div>
                <div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {state.unlockedBadgeIds.length}
                  </div>
                  <div className="text-xs text-[#475569]">Badges</div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FFEDD5] flex items-center justify-center shrink-0">
                  <Flame className="w-6 h-6 text-[#EA580C]" />
                </div>
                <div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A]">
                    {state.streakDays}
                  </div>
                  <div className="text-xs text-[#475569]">Day Streak</div>
                </div>
              </div>

              <div className="col-span-2 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5">
                <div className="font-display font-bold text-sm text-[#0F172A]">Consistency & Growth Trajectory</div>
                <VerticalGrowthChart data={weeklyTrend} />
              </div>
            </div>
          </div>

          {/* Achievements */}
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Achievements & Badges</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ALL_BADGES.map((b) => {
                const unlocked = state.unlockedBadgeIds.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                      unlocked
                        ? "bg-[#F8FAFF] border-[#C7D2FE]"
                        : "bg-[#F8FAFC] border-[#E2E8F0] opacity-55"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                      <BadgeIcon icon={b.icon} />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-[#0F172A]">{b.title}</div>
                      <p className="text-xs text-[#64748B] mt-0.5">{b.description}</p>
                      <div className="text-[11px] font-medium mt-1 text-[#059669]">
                        {unlocked ? "Unlocked" : "In progress"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SKILLS */}
      {tab === "skills" && (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">Observed Skill Growth</h2>
            <p className="text-sm text-[#475569] mt-0.5">
              Updated automatically from Brain Arena challenges and practical scenario assessments.
            </p>
          </div>
          <SkillGrowthBars skills={skillEntries} />
          <p className="text-xs text-[#64748B] pt-2 border-t border-[#F1F5F9]">
            Disclaimer: Scores are practical indicators of observed responses in SwayamSetu exercises, not absolute measurements of intelligence or personality.
          </p>
        </div>
      )}

      {/* REPORTS (PDF-Ready Monthly & Annual Development Report) */}
      {tab === "reports" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="text-sm text-[#475569]">
              Generate fresh AI insights or print/save a formatted PDF report.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={generating}
                onClick={handleGenerateInsights}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-60 text-[#0F172A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Generate AI Summary</span>
              </button>
              <button
                onClick={handlePrintPdf}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Download PDF Report</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-2 text-sm text-red-800 no-print">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Printable Monthly Report Card matching SwayamSetu UI board */}
          <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6 print-card">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="text-xs font-semibold text-[#3B4FE4]">SwayamSetu Development Report</div>
                <h2 className="font-display text-2xl font-bold text-[#0F172A] mt-0.5">
                  Monthly Report — {periodLabel}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Learner: {state.profile.fullName || "Explorer"} · Programme: {state.programme?.title || "Active Journey"}
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-[#475569]">
                Generated {getTodayIso()}
              </span>
            </div>

            <div className="grid sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-5 flex justify-center">
                <ProgressRing percentage={Math.max(completionPct, state.mode === "demo" ? 92 : completionPct)} size={156} strokeWidth={14} label="Goal Readiness" />
              </div>
              <div className="sm:col-span-7 space-y-2.5 text-sm">
                <div className="p-3 rounded-xl bg-[#F8FAFF] flex justify-between">
                  <span className="text-[#475569]">Learning Activities Completed</span>
                  <span className="font-mono tabular-nums font-bold text-[#0F172A]">{completedActivities}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFF] flex justify-between">
                  <span className="text-[#475569]">Brain Arena Challenges</span>
                  <span className="font-mono tabular-nums font-bold text-[#0F172A]">{state.challengeAttempts.length}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFF] flex justify-between">
                  <span className="text-[#475569]">Practical Assessments</span>
                  <span className="font-mono tabular-nums font-bold text-[#0F172A]">{state.assessmentAttempts.length}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFF] flex justify-between">
                  <span className="text-[#475569]">Active Streak</span>
                  <span className="font-mono tabular-nums font-bold text-[#059669]">{state.streakDays} days</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-display font-bold text-base text-[#0F172A]">Top Skills</h3>
              <SkillGrowthBars skills={skillEntries.slice(0, 5)} />
            </div>

            {state.savedReportInsights && (
              <div className="space-y-4 pt-4 border-t border-[#E2E8F0]">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F172A]">
                    {state.savedReportInsights.headline}
                  </h3>
                  <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                    {state.savedReportInsights.summary}
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                  <div className="p-4 rounded-2xl bg-[#ECFDF5] text-[#065F46] space-y-1">
                    <div className="font-bold">Strongest Abilities</div>
                    {state.savedReportInsights.strengths.map((s) => (
                      <div key={s}>• {s}</div>
                    ))}
                  </div>
                  <div className="p-4 rounded-2xl bg-[#EEF2FF] text-[#1E2A78] space-y-1">
                    <div className="font-bold">Next Month Adaptation</div>
                    <p>{state.savedReportInsights.difficultyAdjustment}</p>
                    <p className="pt-1 font-medium">{state.savedReportInsights.nextProgrammeAdvice}</p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <ReportAiButton
                    feature="Progress Report Insights"
                    reportedText={[
                      state.savedReportInsights.headline,
                      state.savedReportInsights.summary,
                      `Strengths: ${state.savedReportInsights.strengths.join("; ")}`,
                      `Next: ${state.savedReportInsights.nextProgrammeAdvice}`,
                    ].join("\n")}
                    userName={state.profile.fullName || "Learner"}
                    onToast={onToast}
                  />
                </div>
              </div>
            )}

            <p className="text-[11px] text-[#64748B] pt-3 border-t border-[#F1F5F9]">
              Important notice: Assessment scores and progress metrics are observed practice indicators based on your SwayamSetu activities, not absolute measurements of intelligence, personality, or clinical status.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
