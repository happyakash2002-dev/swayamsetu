import React, { useState } from "react";
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Mic,
  ClipboardCheck,
} from "lucide-react";
import { AppState, AssessmentEvaluation, AssessmentScenario } from "../types.ts";
import { INITIAL_SCENARIOS } from "../data/initialChallenges.ts";
import { ProgressRing, SkillGrowthBars } from "./VisualCharts.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";
import { formatShortDate } from "../utils/url.ts";

interface AssessmentsViewProps {
  state: AppState;
  onSaveAttempt: (scenario: AssessmentScenario, evaluation: AssessmentEvaluation) => void;
  onToast: (msg: string) => void;
}

export function AssessmentsView({ state, onSaveAttempt, onToast }: AssessmentsViewProps) {
  const [scenarios, setScenarios] = useState<AssessmentScenario[]>(INITIAL_SCENARIOS);
  const [active, setActive] = useState<AssessmentScenario | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { choice?: number; written?: string }>>({});
  const [evaluation, setEvaluation] = useState<AssessmentEvaluation | null>(null);
  const [loadingGen, setLoadingGen] = useState(false);
  const [loadingEval, setLoadingEval] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startScenario = (sc: AssessmentScenario) => {
    setActive(sc);
    setStepIdx(0);
    setAnswers({});
    setEvaluation(null);
    setError(null);
  };

  const handleGenerateScenario = async (type: "daily" | "weekly" | "monthly") => {
    setLoadingGen(true);
    setError(null);
    try {
      const goalsSummary =
        state.interpretation?.objectives.map((o) => o.title).join(", ") ||
        state.goalInputs.learnInput ||
        "communication and leadership";
      const recentTopics = state.activities
        .filter((a) => a.completed)
        .slice(-5)
        .map((a) => a.topic)
        .join(", ");
      const weakSkills = Object.entries(state.skillScores)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 2)
        .map(([s]) => s)
        .join(", ");

      const gen = await api.generateScenario<Omit<AssessmentScenario, "id">>({
        type,
        goalsSummary,
        recentTopics,
        weakSkills,
      });

      const created: AssessmentScenario = {
        ...gen,
        id: `ai-sc-${Date.now()}`,
      };
      setScenarios((prev) => [created, ...prev]);
      startScenario(created);
      onToast(`New ${type} practical scenario ready.`);
    } catch (err) {
      setError((err as Error).message || "Could not generate scenario.");
    } finally {
      setLoadingGen(false);
    }
  };

  const handleEvaluate = async () => {
    if (!active) return;
    setLoadingEval(true);
    setError(null);
    try {
      const summary = active.steps
        .map((step, i) => {
          const ans = answers[step.id] || {};
          if (step.mode === "choice") {
            const chosen =
              typeof ans.choice === "number" ? step.options[ans.choice] : "(no option selected)";
            return `Step ${i + 1} (${step.prompt}): Selected "${chosen}".`;
          }
          return `Step ${i + 1} (${step.prompt}): Written response: "${ans.written || "(blank)"}".`;
        })
        .join("\n");

      const result = await api.evaluateResponse<AssessmentEvaluation>({
        scenarioTitle: active.title,
        contextStory: active.contextStory,
        answersSummary: summary,
        evaluatedSkills: active.evaluatedSkills,
      });

      setEvaluation(result);
      onSaveAttempt(active, result);
      onToast("Evaluation complete! Scores updated in Progress.");
    } catch (err) {
      setError((err as Error).message || "Could not evaluate your responses.");
    } finally {
      setLoadingEval(false);
    }
  };

  const handleVoiceCapture = (stepId: string) => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast("Voice dictation is unavailable in this browser. Type your answer below.");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || "";
        setAnswers((prev) => ({
          ...prev,
          [stepId]: {
            ...prev[stepId],
            written: prev[stepId]?.written ? `${prev[stepId].written} ${transcript}` : transcript,
          },
        }));
      };
      rec.start();
      onToast("Listening for voice response...");
    } catch {
      onToast("Voice input could not start.");
    }
  };

  if (active && evaluation) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-fade-slide-up">
        <button
          onClick={() => setActive(null)}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#DCE3F5] text-sm font-semibold text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Assessments</span>
        </button>

        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-6">
            <ProgressRing percentage={evaluation.overallScore} label="Scenario Score" />
            <div className="flex-1 min-w-[220px] space-y-1.5">
              <div className="text-xs font-medium text-[#059669]">Rubric Evaluation Complete</div>
              <h1 className="font-display text-2xl font-bold text-[#0F172A]">{active.title}</h1>
              <p className="text-sm text-[#475569] leading-relaxed">{evaluation.summaryFeedback}</p>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#F1F5F9]">
            <h2 className="font-display text-base font-bold text-[#0F172A]">Skill Breakdown</h2>
            <SkillGrowthBars
              skills={evaluation.skillScores.map((s) => ({ name: s.skill, score: s.score }))}
            />
            <div className="space-y-1.5 pt-2">
              {evaluation.skillScores.map((s) => (
                <div key={s.skill} className="text-xs text-[#475569]">
                  <strong className="text-[#0F172A]">{s.skill}:</strong> {s.reason}
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-[#ECFDF5] space-y-2">
              <div className="font-bold text-[#065F46]">Strengths Demonstrated</div>
              <ul className="space-y-1 text-[#065F46]">
                {evaluation.strengths.map((st) => (
                  <li key={st} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{st}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFBEB] space-y-2">
              <div className="font-bold text-[#92400E]">Missed Concepts & Next Week</div>
              <ul className="space-y-1 text-[#78350F]">
                {[...evaluation.missedConcepts, ...evaluation.recommendations].map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F1F5F9]">
            <p className="text-[11px] text-[#64748B] flex-1 min-w-[220px]">
              {evaluation.disclaimer ||
                "Assessment scores reflect observed practice performance and are not clinical or absolute measurements of intelligence or personality."}
            </p>
            <ReportAiButton
              feature="Assessment Evaluation"
              reportedText={[
                active.title,
                `Score: ${evaluation.overallScore}%`,
                evaluation.summaryFeedback,
                ...evaluation.skillScores.map((s) => `${s.skill} (${s.score}%): ${s.reason}`),
              ].join("\n")}
              userName={state.profile.fullName || "Learner"}
              onToast={onToast}
            />
          </div>
        </div>
      </div>
    );
  }

  if (active) {
    const step = active.steps[stepIdx];
    const currentAns = answers[step.id] || {};
    const isLast = stepIdx === active.steps.length - 1;

    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-fade-slide-up">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setActive(null)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#DCE3F5] text-sm font-semibold text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit</span>
          </button>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#3B4FE4]">
            Step {stepIdx + 1} of {active.steps.length}
          </span>
        </div>

        <div className="bg-white rounded-3xl border border-[#DCE3F5] shadow-sm p-6 sm:p-8 space-y-5">
          <div>
            <div className="text-xs font-medium text-[#475569]">
              {active.type.toUpperCase()} · {active.domain}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-1">{active.title}</h1>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#EEF2FF]/65 border border-[#C7D2FE] text-sm text-[#1E2A78] leading-relaxed">
            {active.contextStory}
          </div>

          <div className="space-y-3">
            <h2 className="font-display font-bold text-base text-[#0F172A]">{step.prompt}</h2>
            <p className="text-xs text-[#64748B]">Rubric focus: {step.rubricHint}</p>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step.mode === "choice" ? (
              <div className="space-y-2.5">
                {step.options.map((opt, idx) => (
                  <button
                    key={idx}
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [step.id]: { ...prev[step.id], choice: idx },
                      }))
                    }
                    className={`w-full text-left p-4 rounded-2xl border text-sm transition-all cursor-pointer flex items-center gap-3 ${
                      currentAns.choice === idx
                        ? "bg-[#EEF2FF] border-[#3B4FE4] text-[#1E2A78] font-semibold"
                        : "bg-white border-[#E2E8F0] hover:border-[#3B4FE4]/40 text-[#334155]"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        currentAns.choice === idx ? "border-[#3B4FE4] bg-[#3B4FE4]" : "border-[#CBD5E1]"
                      }`}
                    >
                      {currentAns.choice === idx && <span className="w-2 h-2 rounded-full bg-white" />}
                    </span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={currentAns.written || ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [step.id]: { ...prev[step.id], written: e.target.value },
                    }))
                  }
                  placeholder="Type how you would handle this real-world situation..."
                  className="w-full p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
                />
                <button
                  type="button"
                  onClick={() => handleVoiceCapture(step.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4FE4] hover:underline cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Dictate voice answer</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="min-h-[44px] px-5 rounded-xl border border-[#DCE3F5] text-sm font-semibold text-[#475569] disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            {isLast ? (
              <button
                disabled={loadingEval}
                onClick={handleEvaluate}
                className="min-h-[46px] px-7 rounded-2xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-60 text-white font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                {loadingEval ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Evaluating with Rubric...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Submit & Evaluate</span>
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={() => setStepIdx((i) => i + 1)}
                className="min-h-[46px] px-7 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-display font-bold text-sm cursor-pointer"
              >
                Next Step
              </button>
            )}
          </div>

          <div className="h-1.5 rounded-full bg-[#E6ECFA] overflow-hidden">
            <div
              className="h-full bg-[#3B4FE4] transition-all duration-300"
              style={{ width: `${((stepIdx + 1) / active.steps.length) * 100}%` }}
            />
          </div>
          <div className="flex justify-end">
            <ReportAiButton
              feature="Assessment Scenario"
              reportedText={`${active.title}\n${active.contextStory}\n${step.prompt}`}
              userName={state.profile.fullName || "Learner"}
              onToast={onToast}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Practical Assessments
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Real-life scenarios testing application, reasoning, communication, and ethical judgement.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["daily", "weekly", "monthly"] as const).map((t) => (
            <button
              key={t}
              disabled={loadingGen}
              onClick={() => handleGenerateScenario(t)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 capitalize cursor-pointer whitespace-nowrap"
            >
              {loadingGen ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Generate {t}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-2 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-5">
        {scenarios.map((sc) => (
          <div
            key={sc.id}
            className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#3B4FE4] capitalize">
                {sc.type} Assessment · {sc.steps.length} steps
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{sc.title}</h2>
              <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                {sc.contextStory}
              </p>
              <div className="text-[11px] text-[#64748B]">
                Skills: {sc.evaluatedSkills.join(" · ")}
              </div>
            </div>
            <button
              onClick={() => startScenario(sc)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] text-xs font-bold cursor-pointer"
            >
              Start Scenario
            </button>
          </div>
        ))}
      </div>

      {/* Assessment Attempt History */}
      <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-2 font-display text-lg font-bold text-[#0F172A]">
          <ClipboardCheck className="w-5 h-5 text-[#10B981]" />
          <span>Completed Assessments</span>
        </div>
        {state.assessmentAttempts.length === 0 ? (
          <p className="text-sm text-[#64748B]">Complete a scenario above to unlock rubric feedback and skill trends.</p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {state.assessmentAttempts.map((att) => (
              <div key={att.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-[#0F172A]">{att.title}</div>
                  <div className="text-xs text-[#64748B] capitalize">
                    {att.type} · {att.domain} · {formatShortDate(att.date)}
                  </div>
                </div>
                <div className="font-mono tabular-nums font-bold text-sm text-[#059669]">
                  {att.evaluation.overallScore}%
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-[#64748B]">
        Transparency note: Assessment scores are indicators based on observed practice responses, never clinical diagnoses or absolute measurements of intelligence or personality.
      </p>
    </div>
  );
}
