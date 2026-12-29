import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  AlertCircle,
  Sparkles,
  BookOpen,
  Video,
  Headphones,
  Film,
  Tv,
  GraduationCap,
  FileText,
  Gamepad2,
  HelpCircle,
} from "lucide-react";
import {
  AppState,
  CalendarActivity,
  GoalInterpretation,
  LearningFormat,
  LearningObjective,
  Programme,
  ProgrammeDuration,
  SkillLevel,
  ThemeMotif,
} from "../types.ts";
import { AVATAR_PRESETS, LearnerAvatar, MountainSunriseHero } from "./Artwork.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";
import { addDaysIso, getTodayIso } from "../utils/url.ts";
import { VERIFIED_RESOURCES } from "../data/verifiedResources.ts";

interface OnboardingFlowProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onFinish: () => void;
  onBackToWelcome: () => void;
  onToast: (msg: string) => void;
}

const FORMAT_OPTIONS: { id: LearningFormat; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "books", label: "Books & Reading", icon: BookOpen },
  { id: "youtube", label: "YouTube Videos", icon: Video },
  { id: "podcasts", label: "Podcasts", icon: Headphones },
  { id: "documentaries", label: "Movies & Documentaries", icon: Film },
  { id: "web_series", label: "Web Series", icon: Tv },
  { id: "courses", label: "Free Online Courses", icon: GraduationCap },
  { id: "papers", label: "Research Papers", icon: FileText },
  { id: "practical", label: "Practical Exercises", icon: Gamepad2 },
];

const DURATION_OPTIONS: { id: ProgrammeDuration; label: string; days: number }[] = [
  { id: "1_week", label: "One Week", days: 7 },
  { id: "1_month", label: "One Month", days: 30 },
  { id: "3_months", label: "Three Months", days: 90 },
  { id: "6_months", label: "Six Months", days: 180 },
  { id: "1_year", label: "One Year", days: 365 },
  { id: "custom", label: "Custom Duration", days: 45 },
];

export function OnboardingFlow({
  state,
  onUpdate,
  onFinish,
  onBackToWelcome,
  onToast,
}: OnboardingFlowProps) {
  const step = Math.max(1, Math.min(5, state.onboardingStep || 1));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<ProgrammeDuration>("3_months");
  const [customDays, setCustomDays] = useState(45);

  const setStep = (next: number) => {
    setError(null);
    onUpdate((prev) => ({ ...prev, onboardingStep: next }));
  };

  const updateProfile = (patch: Partial<AppState["profile"]>) => {
    onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  };

  const handleInterpretGoals = async () => {
    const { learnInput, skillsInput, becomeInput } = state.goalInputs;
    if (!learnInput.trim() && !skillsInput.trim() && !becomeInput.trim()) {
      setError("Please share at least one goal in any of the three boxes.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const p = state.profile;
      const profileSummary = `Name: ${p.fullName || "Learner"}, Language: ${p.preferredLanguage}, Level: ${p.knowledgeLevel}, Education: ${p.educationLevel} ${p.academicBackground}, Occupation: ${p.occupation}, Daily time: ${p.dailyMinutes} min (${p.preferredLearningTime})`;
      const result = await api.interpretGoals<{
        summary: string;
        objectives: Array<Omit<LearningObjective, "status" | "selectedFormats">>;
        overlappingSkills: string[];
        timelineNotes: string[];
        clarificationQuestions: Array<{ id: string; term: string; question: string; options: string[] }>;
      }>({
        learnInput,
        skillsInput,
        becomeInput,
        profileSummary,
      });

      const interpretation: GoalInterpretation = {
        summary: result.summary,
        objectives: result.objectives.map((obj, idx) => ({
          ...obj,
          id: obj.id || `obj-${Date.now()}-${idx}`,
          status: "active",
          selectedFormats: ["books", "youtube", "courses", "practical"],
        })),
        overlappingSkills: result.overlappingSkills || [],
        timelineNotes: result.timelineNotes || [],
        clarificationQuestions: result.clarificationQuestions || [],
      };

      onUpdate((prev) => ({
        ...prev,
        interpretation,
        onboardingStep: 4,
      }));
      onToast("Your ambitions have been interpreted. Review and approve below.");
    } catch (err) {
      setError((err as Error).message || "Could not interpret your goals.");
    } finally {
      setLoading(false);
    }
  };

  const toggleObjectiveFormat = (objId: string, format: LearningFormat) => {
    onUpdate((prev) => {
      if (!prev.interpretation) return prev;
      return {
        ...prev,
        interpretation: {
          ...prev.interpretation,
          objectives: prev.interpretation.objectives.map((obj) => {
            if (obj.id !== objId) return obj;
            const exists = obj.selectedFormats.includes(format);
            const next = exists
              ? obj.selectedFormats.filter((f) => f !== format)
              : [...obj.selectedFormats, format];
            return { ...obj, selectedFormats: next.length > 0 ? next : [format] };
          }),
        },
      };
    });
  };

  const selectAllFormatsForObjective = (objId: string) => {
    const allIds = FORMAT_OPTIONS.map((f) => f.id);
    onUpdate((prev) => {
      if (!prev.interpretation) return prev;
      return {
        ...prev,
        interpretation: {
          ...prev.interpretation,
          objectives: prev.interpretation.objectives.map((obj) =>
            obj.id === objId ? { ...obj, selectedFormats: allIds } : obj
          ),
        },
      };
    });
  };

  const handleGenerateProgramme = async () => {
    if (!state.interpretation || state.interpretation.objectives.length === 0) {
      setError("Please approve at least one objective first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const startDate = getTodayIso();
      const durMeta = DURATION_OPTIONS.find((d) => d.id === duration) || DURATION_OPTIONS[2];
      const durationLabel = duration === "custom" ? `${customDays} days` : durMeta.label;
      const formatsSummary = state.interpretation.objectives
        .map((o) => `${o.title}: ${o.selectedFormats.join(", ")}`)
        .join(" | ");
      const clarificationAnswers = state.interpretation.clarificationQuestions
        .filter((q) => q.answer)
        .map((q) => `${q.term}: ${q.answer}`)
        .join(" | ");

      const result = await api.generateProgramme<{
        title: string;
        overview: string;
        monthlyThemes: Array<{
          monthKey: string;
          monthLabel: string;
          themeTitle: string;
          focusSummary: string;
          motif: ThemeMotif;
        }>;
        weeklyMilestones: Array<{ week: number; title: string; goalOutcome: string }>;
        activities: Array<{
          dateOffset: number;
          goalCategory: string;
          topic: string;
          objective: string;
          durationMinutes: number;
          format: string;
          resourceTitle: string;
          resourcePlatform: string;
          keyConcepts: string[];
          practicalExercise: string;
          isChallengeDay: boolean;
        }>;
      }>({
        profileSummary: `${state.profile.fullName || "Learner"}, ${state.profile.knowledgeLevel}, ${state.profile.educationLevel}, ${state.profile.occupation}`,
        durationLabel,
        dailyMinutes: state.profile.dailyMinutes,
        startDate,
        objectives: state.interpretation.objectives.map((o) => ({
          title: o.title,
          category: o.category,
          measurableOutcome: o.measurableOutcome,
          selectedFormats: o.selectedFormats,
        })),
        formatsSummary,
        clarificationAnswers,
      });

      const activities: CalendarActivity[] = (result.activities || []).map((a, idx) => {
        const matched = VERIFIED_RESOURCES.find(
          (r) =>
            r.category.toLowerCase() === (a.goalCategory || "").toLowerCase() ||
            r.platform.toLowerCase().includes((a.resourcePlatform || "").toLowerCase())
        );
        const dt = addDaysIso(startDate, Number.isFinite(a.dateOffset) ? a.dateOffset : idx);
        return {
          id: `act-${Date.now()}-${idx}`,
          date: dt,
          originalDate: dt,
          goalCategory: a.goalCategory || "General",
          topic: a.topic,
          objective: a.objective,
          durationMinutes: Math.max(10, Math.min(180, a.durationMinutes || state.profile.dailyMinutes)),
          format: a.format || "courses",
          resourceId: matched?.id,
          resourceTitle: matched ? matched.title : a.resourceTitle,
          resourcePlatform: matched ? matched.platform : a.resourcePlatform || "Open Resource",
          resourceUrl: matched?.url,
          resourceVerified: Boolean(matched),
          keyConcepts: a.keyConcepts || [],
          practicalExercise: a.practicalExercise || "",
          isChallengeDay: Boolean(a.isChallengeDay),
          linkOpened: false,
          completed: false,
          notes: "",
          rescheduleHistory: [],
        };
      });

      const programme: Programme = {
        id: `prog-${Date.now()}`,
        title: result.title || "My Personalized Growth Journey",
        overview: result.overview || "",
        duration,
        durationLabel,
        customDays: duration === "custom" ? customDays : undefined,
        startDate,
        monthlyThemes: result.monthlyThemes || [],
        weeklyMilestones: result.weeklyMilestones || [],
        paused: false,
        createdAt: new Date().toISOString(),
      };

      onUpdate((prev) => ({
        ...prev,
        hasCompletedOnboarding: true,
        onboardingStep: 5,
        interpretation: prev.interpretation
          ? { ...prev.interpretation, approvedAt: new Date().toISOString() }
          : null,
        programme,
        activities,
        unlockedBadgeIds: prev.unlockedBadgeIds.includes("pathfinder")
          ? prev.unlockedBadgeIds
          : [...prev.unlockedBadgeIds, "pathfinder"],
        coachMessages: [
          {
            id: `coach-welcome-${Date.now()}`,
            role: "assistant",
            text: `Welcome to SwayamSetu, ${prev.profile.fullName || "Explorer"}! Your "${programme.title}" roadmap is ready with ${activities.length} structured daily activities. Ask me anything about today's topic, request a challenge, or adjust your pace anytime.`,
            timestamp: new Date().toISOString(),
          },
        ],
      }));

      onToast("Your personalized learning programme is ready!");
      onFinish();
    } catch (err) {
      setError((err as Error).message || "Could not generate your programme right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FF] flex flex-col">
      {/* Subtle hero header matching SwayamSetu UI */}
      <div className="relative h-36 sm:h-44 overflow-hidden">
        <MountainSunriseHero className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F1B4C]/65 to-[#F3F6FF]" />
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between">
          <button
            onClick={() => (step === 1 ? onBackToWelcome() : setStep(step - 1))}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="text-xs sm:text-sm font-mono tabular-nums font-medium text-white/95">
            Step {step} of 5
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="max-w-4xl w-full mx-auto px-4 sm:px-6 -mt-4 relative z-20">
        <div className="h-2 rounded-full bg-white shadow-sm overflow-hidden">
          <div
            className="h-full bg-[#3B4FE4] rounded-full transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>
      </div>

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 flex-1">
        {error && (
          <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Action could not complete</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* STEP 1: Personal Profile */}
        {step === 1 && (
          <div className="bg-white rounded-3xl shadow-sm border border-[#E2E8F0] p-6 sm:p-8 space-y-6 animate-fade-slide-up">
            <div className="text-center max-w-xl mx-auto">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Tell us about yourself
              </h1>
              <p className="text-sm text-[#475569] mt-1.5">
                Optional details stay private on your device and help personalize examples and pacing.
              </p>
            </div>

            <div className="flex flex-col items-center gap-3">
              <LearnerAvatar avatarId={state.profile.avatarId} sizeClass="w-20 h-20" />
              <div className="flex items-center gap-2">
                {AVATAR_PRESETS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => updateProfile({ avatarId: av.id })}
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${av.bg} border-2 transition-transform cursor-pointer ${
                      state.profile.avatarId === av.id
                        ? "border-[#0F172A] scale-110"
                        : "border-white hover:scale-105"
                    }`}
                    title={av.label}
                    aria-label={`Select avatar ${av.label}`}
                  />
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Full name</span>
                <input
                  type="text"
                  value={state.profile.fullName}
                  onChange={(e) => updateProfile({ fullName: e.target.value })}
                  placeholder="e.g. Akash Joshi"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Age or date of birth (optional)</span>
                <input
                  type="text"
                  value={state.profile.ageOrDob || ""}
                  onChange={(e) => updateProfile({ ageOrDob: e.target.value })}
                  placeholder="e.g. 24 or 16 Aug 2002"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Country (optional)</span>
                <input
                  type="text"
                  value={state.profile.country || ""}
                  onChange={(e) => updateProfile({ country: e.target.value })}
                  placeholder="e.g. India"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">State / City (optional)</span>
                <input
                  type="text"
                  value={state.profile.city || ""}
                  onChange={(e) => updateProfile({ city: e.target.value })}
                  placeholder="e.g. Haldwani, Uttarakhand"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Education level</span>
                <select
                  value={state.profile.educationLevel}
                  onChange={(e) => updateProfile({ educationLevel: e.target.value })}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                >
                  <option value="">Select education</option>
                  <option value="School / High School">School / High School</option>
                  <option value="Undergraduate">Undergraduate</option>
                  <option value="Postgraduate">Postgraduate</option>
                  <option value="Doctoral / Research">Doctoral / Research</option>
                  <option value="Self-Taught / Independent">Self-Taught / Independent</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Academic background</span>
                <input
                  type="text"
                  value={state.profile.academicBackground}
                  onChange={(e) => updateProfile({ academicBackground: e.target.value })}
                  placeholder="e.g. MBA, B.Tech, Agriculture, Humanities"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[#334155]">Current profession or occupation</span>
                <input
                  type="text"
                  value={state.profile.occupation}
                  onChange={(e) => updateProfile({ occupation: e.target.value })}
                  placeholder="e.g. Student, Founder, Analyst, Engineer, Educator"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!state.profile.fullName.trim()) {
                    setError("Please enter your name so we can personalize your companion.");
                    return;
                  }
                  setStep(2);
                }}
                className="min-h-[46px] px-7 py-2.5 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Learning Preferences */}
        {step === 2 && (
          <div className="bg-white rounded-3xl shadow-sm border border-[#E2E8F0] p-6 sm:p-8 space-y-6 animate-fade-slide-up">
            <div className="text-center max-w-xl mx-auto">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Your learning preferences
              </h1>
              <p className="text-sm text-[#475569] mt-1.5">
                Set a comfortable daily rhythm. You can adjust these anytime inside Settings.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Preferred language</span>
                <select
                  value={state.profile.preferredLanguage}
                  onChange={(e) => updateProfile({ preferredLanguage: e.target.value })}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Regional / Bilingual">Regional / Bilingual</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Preferred study time</span>
                <select
                  value={state.profile.preferredLearningTime}
                  onChange={(e) =>
                    updateProfile({
                      preferredLearningTime: e.target.value as AppState["profile"]["preferredLearningTime"],
                    })
                  }
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                >
                  <option value="morning">Morning focus</option>
                  <option value="afternoon">Afternoon break</option>
                  <option value="evening">Evening wind-down</option>
                  <option value="flexible">Flexible schedule</option>
                </select>
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#334155]">Current knowledge level</span>
              <div className="grid grid-cols-3 gap-3">
                {(["beginner", "intermediate", "advanced"] as SkillLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateProfile({ knowledgeLevel: lvl })}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-sm font-semibold capitalize transition-all cursor-pointer ${
                      state.profile.knowledgeLevel === lvl
                        ? "bg-[#3B4FE4] text-white border-[#3B4FE4]"
                        : "bg-[#F8FAFF] text-[#334155] border-[#DCE3F5] hover:border-[#3B4FE4]/50"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#334155]">
                <span>Daily available time</span>
                <span className="font-mono tabular-nums text-[#3B4FE4]">
                  {state.profile.dailyMinutes} min / day
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={180}
                step={15}
                value={state.profile.dailyMinutes}
                onChange={(e) => updateProfile({ dailyMinutes: Number(e.target.value) })}
                className="w-full accent-[#3B4FE4]"
              />
              <div className="flex justify-between text-[11px] text-[#64748B] font-mono">
                <span>15 min</span>
                <span>45 min</span>
                <span>90 min</span>
                <span>180 min</span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">Gentle reminders</div>
                  <div className="text-xs text-[#64748B]">Daily check-in at {state.profile.reminderTime}</div>
                </div>
                <input
                  type="checkbox"
                  checked={state.profile.notificationsEnabled}
                  onChange={(e) => updateProfile({ notificationsEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#3B4FE4]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]">Reduced motion</div>
                  <div className="text-xs text-[#64748B]">Accessibility preference</div>
                </div>
                <input
                  type="checkbox"
                  checked={state.profile.reducedMotion}
                  onChange={(e) => updateProfile({ reducedMotion: e.target.checked })}
                  className="w-4 h-4 accent-[#3B4FE4]"
                />
              </label>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl border border-[#DCE3F5] text-[#334155] font-semibold text-sm hover:bg-[#F8FAFF] cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[46px] px-7 py-2.5 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <span>Next: Set Goals</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: EXACTLY THREE OPEN-ENDED GOAL INPUTS */}
        {step === 3 && (
          <div className="bg-white rounded-3xl shadow-sm border border-[#E2E8F0] p-6 sm:p-8 space-y-6 animate-fade-slide-up">
            <div className="text-center max-w-xl mx-auto">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                What do you want to achieve?
              </h1>
              <p className="text-sm text-[#475569] mt-1.5">
                No fixed course catalog. Share your ambitions in your own words — our AI will interpret and clarify them with you.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#0F172A]">
                  What do you want to learn or develop?
                </span>
                <textarea
                  rows={3}
                  value={state.goalInputs.learnInput}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      goalInputs: { ...prev.goalInputs, learnInput: e.target.value },
                    }))
                  }
                  placeholder="e.g. I want to understand psychology and human behaviour, AI fundamentals, finance, or sustainable agriculture..."
                  className="w-full p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4] resize-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#0F172A]">
                  What skills or abilities do you want to improve?
                </span>
                <textarea
                  rows={3}
                  value={state.goalInputs.skillsInput}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      goalInputs: { ...prev.goalInputs, skillsInput: e.target.value },
                    }))
                  }
                  placeholder="e.g. Negotiation, communication, emotional maturity, critical thinking, or French conversation..."
                  className="w-full p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4] resize-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#0F172A]">
                  What do you want to become or accomplish?
                </span>
                <textarea
                  rows={3}
                  value={state.goalInputs.becomeInput}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      goalInputs: { ...prev.goalInputs, becomeInput: e.target.value },
                    }))
                  }
                  placeholder="e.g. Become intellectually stronger, launch an ethical venture, or grow into an exceptional leader..."
                  className="w-full p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4] resize-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl border border-[#DCE3F5] text-[#334155] font-semibold text-sm hover:bg-[#F8FAFF] cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleInterpretGoals}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Interpreting Goals...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Interpret My Goals</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: AI Goal Interpretation & Approval */}
        {step === 4 && state.interpretation && (
          <div className="bg-white rounded-3xl shadow-sm border border-[#E2E8F0] p-6 sm:p-8 space-y-6 animate-fade-slide-up">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Review your interpreted objectives
              </h1>
              <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
                {state.interpretation.summary}
              </p>
            </div>

            {state.interpretation.clarificationQuestions.length > 0 && (
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#92400E]">
                  <HelpCircle className="w-4 h-4" />
                  <span>Clarification needed before finalizing</span>
                </div>
                {state.interpretation.clarificationQuestions.map((cq) => (
                  <div key={cq.id} className="space-y-2">
                    <p className="text-sm text-[#78350F] font-medium">{cq.question}</p>
                    <div className="flex flex-wrap gap-2">
                      {cq.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              interpretation: prev.interpretation
                                ? {
                                    ...prev.interpretation,
                                    clarificationQuestions: prev.interpretation.clarificationQuestions.map(
                                      (item) => (item.id === cq.id ? { ...item, answer: opt } : item)
                                    ),
                                  }
                                : null,
                            }))
                          }
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            cq.answer === opt
                              ? "bg-[#92400E] text-white border-[#92400E]"
                              : "bg-white text-[#78350F] border-[#FCD34D] hover:bg-[#FEF3C7]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {state.interpretation.objectives.map((obj, idx) => (
                <div
                  key={obj.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={obj.title}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          interpretation: prev.interpretation
                            ? {
                                ...prev.interpretation,
                                objectives: prev.interpretation.objectives.map((o) =>
                                  o.id === obj.id ? { ...o, title: e.target.value } : o
                                ),
                              }
                            : null,
                        }))
                      }
                      className="font-display font-bold text-[#0F172A] bg-transparent border-b border-transparent focus:border-[#3B4FE4] focus:outline-none text-base flex-1 min-w-[200px]"
                    />
                    <span className="text-xs text-[#475569] font-medium">
                      0{idx + 1} · {obj.category} · {obj.suggestedLevel}
                    </span>
                  </div>
                  <p className="text-sm text-[#475569]">{obj.description}</p>
                  <p className="text-xs text-[#059669] font-medium">
                    Outcome: {obj.measurableOutcome}
                  </p>
                </div>
              ))}
            </div>

            {(state.interpretation.overlappingSkills.length > 0 ||
              state.interpretation.timelineNotes.length > 0) && (
              <div className="grid sm:grid-cols-2 gap-4 text-xs text-[#334155]">
                {state.interpretation.overlappingSkills.length > 0 && (
                  <div className="p-4 rounded-2xl bg-[#EEF2FF] space-y-1">
                    <div className="font-semibold text-[#1E2A78]">Shared core skills</div>
                    <p>{state.interpretation.overlappingSkills.join(" · ")}</p>
                  </div>
                )}
                {state.interpretation.timelineNotes.length > 0 && (
                  <div className="p-4 rounded-2xl bg-[#ECFDF5] space-y-1">
                    <div className="font-semibold text-[#065F46]">Timeline check</div>
                    <p>{state.interpretation.timelineNotes.join(" ")}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <ReportAiButton
                feature="Goal Interpretation"
                reportedText={[
                  state.interpretation.summary,
                  ...state.interpretation.objectives.map(
                    (o) => `- ${o.title}: ${o.description} (Outcome: ${o.measurableOutcome})`
                  ),
                ].join("\n")}
                userName={state.profile.fullName || "Learner"}
                onToast={onToast}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl border border-[#DCE3F5] text-[#334155] font-semibold text-sm hover:bg-[#F8FAFF] cursor-pointer"
              >
                Edit Goals
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="min-h-[46px] px-7 py-2.5 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Approve & Choose Formats</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: Programme Duration & Per-Goal Learning Formats */}
        {step === 5 && state.interpretation && (
          <div className="bg-white rounded-3xl shadow-sm border border-[#E2E8F0] p-6 sm:p-8 space-y-7 animate-fade-slide-up">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Choose duration & learning formats
              </h1>
              <p className="text-sm text-[#475569] mt-1.5">
                Pick a realistic timeline and assign different zero-cost learning formats to each goal.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Programme duration</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDuration(opt.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                      duration === opt.id
                        ? "bg-[#3B4FE4] text-white border-[#3B4FE4]"
                        : "bg-[#F8FAFF] text-[#334155] border-[#DCE3F5] hover:border-[#3B4FE4]/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {duration === "custom" && (
                <label className="flex items-center gap-3 text-sm text-[#334155] pt-1">
                  <span>Custom days:</span>
                  <input
                    type="number"
                    min={7}
                    max={730}
                    value={customDays}
                    onChange={(e) => setCustomDays(Math.max(7, Math.min(730, Number(e.target.value) || 30)))}
                    className="w-24 min-h-[40px] px-3 rounded-xl border border-[#DCE3F5] font-mono tabular-nums"
                  />
                </label>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A]">Learning formats per goal</h2>
              {state.interpretation.objectives.map((obj) => (
                <div
                  key={obj.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm sm:text-base text-[#0F172A]">
                      {obj.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => selectAllFormatsForObjective(obj.id)}
                      className="text-xs font-semibold text-[#3B4FE4] hover:underline cursor-pointer"
                    >
                      Select all formats
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {FORMAT_OPTIONS.map((fmt) => {
                      const Icon = fmt.icon;
                      const active = obj.selectedFormats.includes(fmt.id);
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => toggleObjectiveFormat(obj.id, fmt.id)}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                            active
                              ? "bg-[#EEF2FF] text-[#1E2A78] border-[#3B4FE4]"
                              : "bg-white text-[#475569] border-[#E2E8F0] hover:border-[#3B4FE4]/40"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{fmt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="min-h-[46px] px-5 py-2.5 rounded-2xl border border-[#DCE3F5] text-[#334155] font-semibold text-sm hover:bg-[#F8FAFF] cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleGenerateProgramme}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-60 text-[#0F172A] font-display font-bold text-sm flex items-center gap-2 shadow-sm cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Building Your Roadmap...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate My Plan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
