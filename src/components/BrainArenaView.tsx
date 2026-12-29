import React, { useEffect, useState } from "react";
import {
  Star,
  Clock,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Mic,
  ArrowLeft,
  Trophy,
} from "lucide-react";
import { AppState, ArenaChallenge, SkillLevel } from "../types.ts";
import { ARENA_CATEGORIES, INITIAL_CHALLENGES } from "../data/initialChallenges.ts";
import { TrophyBurst } from "./Artwork.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";

interface BrainArenaViewProps {
  state: AppState;
  onCompleteChallenge: (payload: {
    challenge: ArenaChallenge;
    score: number;
    passed: boolean;
  }) => void;
  onToast: (msg: string) => void;
}

export function BrainArenaView({ state, onCompleteChallenge, onToast }: BrainArenaViewProps) {
  const [challenges, setChallenges] = useState<ArenaChallenge[]>(INITIAL_CHALLENGES);
  const [active, setActive] = useState<ArenaChallenge | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [writtenAnswer, setWrittenAnswer] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [result, setResult] = useState<{
    score: number;
    passed: boolean;
    xpEarned: number;
    feedback: string;
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [difficulty, setDifficulty] = useState<SkillLevel>(state.profile.knowledgeLevel);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active || result || secondsLeft <= 0) return;
    const t = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [active, result, secondsLeft]);

  const startChallenge = (ch: ArenaChallenge) => {
    setActive(ch);
    setSelectedOption(null);
    setWrittenAnswer("");
    setResult(null);
    setSecondsLeft(ch.timeLimitSeconds || 180);
    setError(null);
  };

  const handleGenerateAiChallenge = async (category: string) => {
    setGenerating(true);
    setError(null);
    try {
      const goalsSummary =
        state.interpretation?.objectives.map((o) => o.title).join(", ") ||
        state.goalInputs.learnInput ||
        "critical thinking and communication";
      const mode = Math.random() > 0.35 ? "choice" : "written";
      const gen = await api.generateChallenge<Omit<ArenaChallenge, "id">>({
        category,
        difficulty,
        mode,
        goalsSummary,
      });
      const newCh: ArenaChallenge = {
        ...gen,
        id: `ai-ch-${Date.now()}`,
        xpReward: Math.max(50, Math.min(200, gen.xpReward || 100)),
        timeLimitSeconds: Math.max(60, Math.min(360, gen.timeLimitSeconds || 180)),
      };
      setChallenges((prev) => [newCh, ...prev]);
      startChallenge(newCh);
      onToast(`New ${category} challenge generated!`);
    } catch (err) {
      setError((err as Error).message || "Could not generate a new challenge.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = () => {
    if (!active) return;
    if (active.mode === "choice") {
      if (selectedOption === null) {
        setError("Please select an option before submitting.");
        return;
      }
      const passed = selectedOption === active.correctIndex;
      const score = passed ? 95 : 55;
      const xpEarned = passed ? active.xpReward : Math.round(active.xpReward * 0.4);
      setResult({
        score,
        passed,
        xpEarned,
        feedback: active.explanation,
      });
      onCompleteChallenge({ challenge: active, score, passed });
    } else {
      if (writtenAnswer.trim().length < 20) {
        setError("Please write at least a couple of thoughtful sentences.");
        return;
      }
      const lenBonus = Math.min(20, Math.floor(writtenAnswer.trim().length / 15));
      const score = Math.min(96, 72 + lenBonus);
      const passed = score >= 75;
      const xpEarned = active.xpReward;
      setResult({
        score,
        passed,
        xpEarned,
        feedback: active.explanation,
      });
      onCompleteChallenge({ challenge: active, score, passed });
    }
    setError(null);
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; start: () => void } }).webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast("Voice typing is not supported in this browser. Type your response below.");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || "";
        setWrittenAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.start();
      onToast("Listening for your voice response...");
    } catch {
      onToast("Could not start voice input. Please type your response.");
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  // Reward Celebration Screen matching SwayamSetu UI board
  if (active && result) {
    return (
      <div className="rounded-3xl bg-gradient-to-b from-[#0F1B4C] via-[#1E2A78] to-[#0B1235] text-white p-8 sm:p-10 text-center space-y-6 shadow-xl animate-fade-slide-up max-w-2xl mx-auto">
        <TrophyBurst className="w-32 h-32 mx-auto" />
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-extrabold">
            {result.passed ? "Challenge Complete!" : "Strong Effort!"}
          </h1>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#FDE047]">
            +{result.xpEarned} XP
          </div>
          <p className="text-sm text-blue-100/85">
            Observed Score: <span className="font-mono tabular-nums font-bold">{result.score}%</span> · Skill: {active.skillTag}
          </p>
        </div>

        <div className="text-left rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 space-y-2">
          <div className="text-xs font-bold text-[#6EE7B7]">Explanation & Takeaway</div>
          <p className="text-sm text-blue-50 leading-relaxed">{result.feedback}</p>
          {active.idealKeyPoints.length > 0 && (
            <ul className="pt-2 space-y-1 text-xs text-blue-100/85">
              {active.idealKeyPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end pt-2">
            <ReportAiButton
              variant="dark"
              feature="Brain Arena Challenge"
              reportedText={`${active.title}\n${active.storySetup}\n${active.prompt}\nFeedback: ${result.feedback}`}
              userName={state.profile.fullName || "Learner"}
              onToast={onToast}
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={() => setActive(null)}
            className="min-h-[46px] px-7 py-2.5 rounded-2xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] font-display font-bold text-sm cursor-pointer"
          >
            Continue Playing
          </button>
        </div>
      </div>
    );
  }

  // Active Challenge Play Screen
  if (active) {
    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-fade-slide-up">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => setActive(null)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#DCE3F5] text-sm font-semibold text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Arena</span>
          </button>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums font-bold text-[#1E2A78]">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-4 h-4 text-[#F59E0B]" />
              {formatTimer(secondsLeft)}
            </span>
            <span className="inline-flex items-center gap-1 text-[#D97706]">
              <Star className="w-4 h-4" />+{active.xpReward} XP
            </span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#DCE3F5] shadow-sm p-6 sm:p-8 space-y-5">
          <div>
            <div className="text-xs font-medium text-[#3B4FE4]">
              {active.category} · {active.difficulty} · {active.skillTag}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
              {active.title}
            </h1>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#334155] leading-relaxed">
            {active.storySetup}
          </div>

          <p className="font-display font-semibold text-base text-[#0F172A]">{active.prompt}</p>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {active.mode === "choice" ? (
            <div className="space-y-2.5">
              {active.options.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedOption(idx)}
                  className={`w-full text-left p-4 rounded-2xl border text-sm transition-all cursor-pointer flex items-center gap-3 ${
                    selectedOption === idx
                      ? "bg-[#EEF2FF] border-[#3B4FE4] text-[#1E2A78] font-semibold"
                      : "bg-white border-[#E2E8F0] hover:border-[#3B4FE4]/40 text-[#334155]"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selectedOption === idx ? "border-[#3B4FE4] bg-[#3B4FE4]" : "border-[#CBD5E1]"
                    }`}
                  >
                    {selectedOption === idx && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={5}
                value={writtenAnswer}
                onChange={(e) => setWrittenAnswer(e.target.value)}
                placeholder="Write your reasoning, message, or response here..."
                className="w-full p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
              />
              <button
                type="button"
                onClick={handleVoiceInput}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4FE4] hover:underline cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Add voice response (if supported)</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <ReportAiButton
              feature="Brain Arena Challenge"
              reportedText={`${active.title}\n${active.storySetup}\n${active.prompt}`}
              userName={state.profile.fullName || "Learner"}
              onToast={onToast}
            />
            <button
              onClick={handleSubmit}
              className="min-h-[46px] px-7 py-2.5 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-display font-bold text-sm cursor-pointer"
            >
              Submit Answer
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main Brain Arena Hub (midnight sapphire aesthetic matching SwayamSetu UI board)
  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="rounded-3xl bg-gradient-to-br from-[#0B1235] via-[#1A2868] to-[#0F1B4C] text-white p-6 sm:p-8 space-y-6 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Brain Arena</h1>
            <p className="text-sm text-blue-100/80 mt-0.5">
              Play. Learn. Grow. Interactive challenges tailored to your active ambitions.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="px-4 py-2 rounded-2xl bg-[#FBBF24] text-[#0F172A] font-mono tabular-nums font-bold text-sm flex items-center gap-1.5">
              <Star className="w-4 h-4" />
              <span>{state.xp.toLocaleString()} XP</span>
            </div>
          </div>
        </div>

        {/* Featured Today's Challenge */}
        <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="text-xs font-semibold text-[#FDE68A]">Today's Featured Case</div>
            <h2 className="font-display text-xl font-bold">{challenges[0].title}</h2>
            <p className="text-xs sm:text-sm text-blue-100/85 line-clamp-2">
              {challenges[0].storySetup}
            </p>
          </div>
          <button
            onClick={() => startChallenge(challenges[0])}
            className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] font-display font-bold text-sm cursor-pointer whitespace-nowrap"
          >
            Start Game →
          </button>
        </div>

        {/* AI Challenge Generator Controls */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-white">Game Categories (Click to generate fresh AI challenge)</span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as SkillLevel)}
              className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-xs font-semibold text-white"
            >
              <option value="beginner" className="text-[#0F172A]">Beginner</option>
              <option value="intermediate" className="text-[#0F172A]">Intermediate</option>
              <option value="advanced" className="text-[#0F172A]">Advanced</option>
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ARENA_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                disabled={generating}
                onClick={() => handleGenerateAiChallenge(cat.id)}
                className={`p-4 rounded-2xl bg-gradient-to-br ${cat.gradient} text-left text-white hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60`}
              >
                <div className="font-display font-bold text-sm sm:text-base">{cat.label}</div>
                <div className="text-[11px] text-white/85 mt-0.5">{cat.desc}</div>
              </button>
            ))}
          </div>

          {generating && (
            <div className="flex items-center gap-2 text-xs text-[#FDE68A]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating a personalized challenge from your goals...</span>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/20 border border-red-300/40 text-xs text-red-100 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>

      {/* Challenge Deck + Personal Best History */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Ready-to-Play Challenges</h2>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">
              {challenges.length} available
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3.5">
            {challenges.map((ch) => (
              <div
                key={ch.id}
                className="p-4 rounded-2xl bg-[#F8FAFF] border border-[#DCE3F5] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-[#475569]">
                    {ch.category} · {ch.difficulty} · {ch.xpReward} XP
                  </div>
                  <h3 className="font-display font-bold text-sm text-[#0F172A]">{ch.title}</h3>
                  <p className="text-xs text-[#64748B] line-clamp-2">{ch.storySetup}</p>
                </div>
                <button
                  onClick={() => startChallenge(ch)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Play</span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-[#0F172A]">
            <Trophy className="w-5 h-5 text-[#F59E0B]" />
            <span>Recent Scores</span>
          </div>
          {state.challengeAttempts.length === 0 ? (
            <p className="text-sm text-[#64748B]">Complete a challenge to record your first personal best.</p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {state.challengeAttempts.slice(0, 6).map((att) => (
                <div key={att.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0F172A] truncate">{att.title}</div>
                    <div className="text-[11px] text-[#64748B]">{att.skillTag}</div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-[#059669] shrink-0">
                    {att.score}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
