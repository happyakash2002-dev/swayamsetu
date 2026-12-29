import React, { useState } from "react";
import { Pause, Play, Sparkles, Trash2, Plus, Check, AlertCircle, Loader2 } from "lucide-react";
import { AppState, GoalInterpretation, LearningFormat, LearningObjective } from "../types.ts";
import { FORMAT_META } from "../data/verifiedResources.ts";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";

interface GoalsViewProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onReopenOnboarding: () => void;
  onToast: (msg: string) => void;
}

export function GoalsView({ state, onUpdate, onReopenOnboarding, onToast }: GoalsViewProps) {
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalCategory, setNewGoalCategory] = useState("Leadership");
  const [newGoalOutcome, setNewGoalOutcome] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [reinterpreting, setReinterpreting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const objectives = state.interpretation?.objectives || [];

  const handleToggleStatus = (id: string) => {
    onUpdate((prev) => {
      if (!prev.interpretation) return prev;
      return {
        ...prev,
        interpretation: {
          ...prev.interpretation,
          objectives: prev.interpretation.objectives.map((o) =>
            o.id === id
              ? { ...o, status: o.status === "paused" ? "active" : "paused" }
              : o
          ),
        },
      };
    });
    onToast("Goal status updated while preserving your history.");
  };

  const handleRemove = (id: string) => {
    onUpdate((prev) => {
      if (!prev.interpretation) return prev;
      return {
        ...prev,
        interpretation: {
          ...prev.interpretation,
          objectives: prev.interpretation.objectives.filter((o) => o.id !== id),
        },
      };
    });
    onToast("Goal removed from active list.");
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const obj: LearningObjective = {
      id: `obj-${Date.now()}`,
      title: newGoalTitle.trim(),
      category: newGoalCategory,
      description: `Custom learner goal focused on ${newGoalCategory.toLowerCase()}.`,
      measurableOutcome: newGoalOutcome.trim() || "Complete weekly open-resource study and practical assessments.",
      suggestedLevel: state.profile.knowledgeLevel,
      sourceBox: "combined",
      underlyingSkills: ["Critical Thinking", "Practical Application"],
      status: "active",
      selectedFormats: ["books", "courses", "practical"],
    };
    onUpdate((prev) => ({
      ...prev,
      interpretation: prev.interpretation
        ? { ...prev.interpretation, objectives: [...prev.interpretation.objectives, obj] }
        : {
            summary: "Your self-directed goals.",
            objectives: [obj],
            overlappingSkills: [],
            timelineNotes: [],
            clarificationQuestions: [],
            approvedAt: new Date().toISOString(),
          },
    }));
    setNewGoalTitle("");
    setNewGoalOutcome("");
    setShowAdd(false);
    onToast("Added new simultaneous goal.");
  };

  const handleReinterpret = async () => {
    setReinterpreting(true);
    setError(null);
    try {
      const result = await api.interpretGoals<{
        summary: string;
        objectives: Array<Omit<LearningObjective, "status" | "selectedFormats">>;
        overlappingSkills: string[];
        timelineNotes: string[];
        clarificationQuestions: Array<{ id: string; term: string; question: string; options: string[] }>;
      }>({
        learnInput: state.goalInputs.learnInput,
        skillsInput: state.goalInputs.skillsInput,
        becomeInput: state.goalInputs.becomeInput,
        profileSummary: `${state.profile.fullName}, ${state.profile.knowledgeLevel}, ${state.profile.dailyMinutes} min/day`,
      });
      const updated: GoalInterpretation = {
        summary: result.summary,
        objectives: result.objectives.map((o, i) => ({
          ...o,
          id: o.id || `obj-re-${Date.now()}-${i}`,
          status: "active",
          selectedFormats: ["books", "youtube", "courses", "practical"],
        })),
        overlappingSkills: result.overlappingSkills || [],
        timelineNotes: result.timelineNotes || [],
        clarificationQuestions: result.clarificationQuestions || [],
        approvedAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({ ...prev, interpretation: updated }));
      onToast("AI refreshed your interpreted objectives.");
    } catch (err) {
      setError((err as Error).message || "Could not re-interpret goals.");
    } finally {
      setReinterpreting(false);
    }
  };

  const toggleFormat = (objId: string, fmt: LearningFormat) => {
    onUpdate((prev) => {
      if (!prev.interpretation) return prev;
      return {
        ...prev,
        interpretation: {
          ...prev.interpretation,
          objectives: prev.interpretation.objectives.map((o) => {
            if (o.id !== objId) return o;
            const has = o.selectedFormats.includes(fmt);
            const next = has ? o.selectedFormats.filter((f) => f !== fmt) : [...o.selectedFormats, fmt];
            return { ...o, selectedFormats: next.length > 0 ? next : [fmt] };
          }),
        },
      };
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            My Goals & Ambitions
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            Edit your three open-ended inputs, manage multiple goals, or pause anytime without losing history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#DCE3F5] text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFF] flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Goal</span>
          </button>
          <button
            onClick={onReopenOnboarding}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-sm font-semibold cursor-pointer"
          >
            Rebuild Roadmap
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-sm text-red-800">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Three open-ended ambition boxes */}
      <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">What do you want to achieve?</h2>
          <button
            disabled={reinterpreting}
            onClick={handleReinterpret}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] disabled:opacity-60 text-[#0F172A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {reinterpreting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Re-interpret with AI</span>
          </button>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-[#334155]">What do you want to learn or develop?</span>
            <textarea
              rows={3}
              value={state.goalInputs.learnInput}
              onChange={(e) =>
                onUpdate((prev) => ({ ...prev, goalInputs: { ...prev.goalInputs, learnInput: e.target.value } }))
              }
              className="w-full p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-[#334155]">What skills or abilities do you want to improve?</span>
            <textarea
              rows={3}
              value={state.goalInputs.skillsInput}
              onChange={(e) =>
                onUpdate((prev) => ({ ...prev, goalInputs: { ...prev.goalInputs, skillsInput: e.target.value } }))
              }
              className="w-full p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-[#334155]">What do you want to become or accomplish?</span>
            <textarea
              rows={3}
              value={state.goalInputs.becomeInput}
              onChange={(e) =>
                onUpdate((prev) => ({ ...prev, goalInputs: { ...prev.goalInputs, becomeInput: e.target.value } }))
              }
              className="w-full p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
            />
          </label>
        </div>
      </div>

      {/* Active AI Interpretation / Plan Summary */}
      {(state.interpretation?.summary || state.programme?.overview) && (
        <div className="bg-white rounded-3xl border border-[#DCE3F5] shadow-sm p-5 space-y-2">
          <div className="text-xs font-semibold text-[#3B4FE4]">
            {state.programme?.title || "Current Learning Plan Summary"}
          </div>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {state.programme?.overview || state.interpretation?.summary}
          </p>
          <div className="flex justify-end pt-1">
            <ReportAiButton
              feature="Learning Plan"
              reportedText={[
                state.programme?.title || "",
                state.programme?.overview || "",
                state.interpretation?.summary || "",
                ...objectives.map((o) => `- ${o.title}: ${o.measurableOutcome}`),
              ]
                .filter(Boolean)
                .join("\n")}
              userName={state.profile.fullName || "Learner"}
              onToast={onToast}
            />
          </div>
        </div>
      )}

      {/* Add goal inline drawer */}
      {showAdd && (
        <form onSubmit={handleAddGoal} className="bg-white rounded-3xl border border-[#3B4FE4]/30 shadow-sm p-6 space-y-4">
          <h3 className="font-display font-bold text-[#0F172A]">Add a simultaneous goal</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Goal title</span>
              <input
                type="text"
                required
                value={newGoalTitle}
                onChange={(e) => setNewGoalTitle(e.target.value)}
                placeholder="e.g. Conversational French"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Domain / Subject</span>
              <input
                type="text"
                value={newGoalCategory}
                onChange={(e) => setNewGoalCategory(e.target.value)}
                placeholder="e.g. Languages, Biotech, Finance"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Measurable outcome</span>
            <input
              type="text"
              value={newGoalOutcome}
              onChange={(e) => setNewGoalOutcome(e.target.value)}
              placeholder="e.g. Hold a 5-minute everyday conversation confidently"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 rounded-xl border border-[#DCE3F5] text-sm font-medium text-[#475569] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#10B981] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Save Goal</span>
            </button>
          </div>
        </form>
      )}

      {/* Active / Paused Goals List */}
      <div className="grid md:grid-cols-2 gap-5">
        {objectives.map((obj) => (
          <div
            key={obj.id}
            className={`bg-white rounded-3xl border shadow-sm p-6 space-y-4 ${
              obj.status === "paused" ? "border-[#E2E8F0] opacity-75" : "border-[#DCE3F5]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#475569]">
                  {obj.category} · {obj.suggestedLevel} · {obj.status === "paused" ? "Paused" : "Active"}
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">{obj.title}</h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleToggleStatus(obj.id)}
                  title={obj.status === "paused" ? "Resume goal" : "Pause goal"}
                  className="w-9 h-9 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-[#3B4FE4] flex items-center justify-center cursor-pointer"
                >
                  {obj.status === "paused" ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => handleRemove(obj.id)}
                  title="Remove goal"
                  className="w-9 h-9 rounded-xl bg-[#F8FAFF] hover:bg-red-50 text-[#64748B] hover:text-red-600 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-sm text-[#475569] leading-relaxed">{obj.description}</p>
            <div className="text-xs font-medium text-[#059669]">Outcome: {obj.measurableOutcome}</div>

            <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
              <div className="text-xs font-semibold text-[#334155]">Learning formats</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(FORMAT_META).map(([key, meta]) => {
                  const fmt = key as LearningFormat;
                  const active = obj.selectedFormats.includes(fmt);
                  return (
                    <button
                      key={key}
                      onClick={() => toggleFormat(obj.id, fmt)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#EEF2FF] text-[#1E2A78] border-[#3B4FE4]"
                          : "bg-white text-[#64748B] border-[#E2E8F0] hover:border-[#3B4FE4]/40"
                      }`}
                    >
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
