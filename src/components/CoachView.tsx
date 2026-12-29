import React, { useRef, useState } from "react";
import { Send, Loader2, AlertCircle, Trash2 } from "lucide-react";
import { AppState, CoachMessage } from "../types.ts";
import { CoachMascot } from "./Artwork.tsx";
import { ReportAiButton } from "./ReportAiButton.tsx";
import { api } from "../utils/api.ts";
import { getTodayIso } from "../utils/url.ts";

interface CoachViewProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onToast: (msg: string) => void;
}

const QUICK_PROMPTS = [
  "What should I learn today?",
  "Explain today's topic simply",
  "Give me a practical challenge",
  "Help me improve my weakest skill",
  "How is my monthly progress looking?",
  "Recommend another free open resource",
];

export function CoachView({ state, onUpdate, onToast }: CoachViewProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const buildContext = () => {
    const today = getTodayIso();
    const todayAct = state.activities.find((a) => a.date === today) || state.activities.find((a) => !a.completed);
    const goals = state.interpretation?.objectives.map((o) => `${o.title} (${o.status})`).join("; ") || "Not set yet";
    const weakSkill = Object.entries(state.skillScores).sort((a, b) => a[1] - b[1])[0];
    const completed = state.activities.filter((a) => a.completed).length;

    return `Learner: ${state.profile.fullName || "Explorer"}, Level: ${state.profile.knowledgeLevel}, Language: ${state.profile.preferredLanguage}, Daily time: ${state.profile.dailyMinutes} min.
Goals: ${goals}
Programme: ${state.programme?.title || "None"} (${completed}/${state.activities.length} activities done, streak ${state.streakDays} days, ${state.xp} XP).
Today's activity: ${todayAct ? `${todayAct.topic} — ${todayAct.objective}` : "Flexible day"}
Weakest observed skill: ${weakSkill ? `${weakSkill[0]} (${weakSkill[1]}%)` : "Balanced"}
Recent assessment count: ${state.assessmentAttempts.length}`;
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg: CoachMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...state.coachMessages, userMsg];
    onUpdate((prev) => ({ ...prev, coachMessages: nextHistory }));
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const { reply } = await api.coachChat({
        message: text,
        learnerContext: buildContext(),
        history: state.coachMessages.map((m) => ({ role: m.role, text: m.text })),
      });
      const assistantMsg: CoachMessage = {
        id: `msg-a-${Date.now()}`,
        role: "assistant",
        text: reply,
        timestamp: new Date().toISOString(),
      };
      onUpdate((prev) => ({ ...prev, coachMessages: [...prev.coachMessages, assistantMsg] }));
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    } catch (err) {
      setError((err as Error).message || "Coach could not reply right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    onUpdate((prev) => ({ ...prev, coachMessages: [] }));
    onToast("Conversation cleared.");
  };

  return (
    <div className="space-y-5 animate-fade-slide-up flex flex-col h-[calc(100vh-140px)] min-h-[540px]">
      <div className="flex items-center justify-between gap-4 shrink-0">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">AI Coach</h1>
          <p className="text-sm text-[#475569]">
            Your personal guide — already aware of your goals, schedule, and progress.
          </p>
        </div>
        {state.coachMessages.length > 0 && (
          <button
            onClick={handleClear}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#DCE3F5] text-xs font-semibold text-[#64748B] hover:text-red-600 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Chat</span>
          </button>
        )}
      </div>

      <div className="flex-1 bg-white rounded-3xl border border-[#E2E8F0] shadow-sm flex flex-col overflow-hidden">
        {/* Scrollable Chat Thread */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {state.coachMessages.length === 0 && (
            <div className="text-center py-6 space-y-3">
              <CoachMascot className="w-28 h-28 mx-auto" />
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Hi {state.profile.fullName?.split(" ")[0] || "Explorer"}!
              </h2>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                How can I help your learning journey today? Tap a quick prompt below or ask anything in your own words.
              </p>
            </div>
          )}

          {state.coachMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"} gap-1`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-[#3B4FE4] text-white"
                    : "bg-[#F3F6FF] text-[#0F172A] border border-[#DCE3F5]"
                }`}
              >
                {msg.text}
              </div>
              {msg.role === "assistant" && (
                <ReportAiButton
                  feature="AI Coach"
                  reportedText={msg.text}
                  userName={state.profile.fullName || "Learner"}
                  onToast={onToast}
                  className="px-1"
                />
              )}
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-[#F3F6FF] border border-[#DCE3F5] text-sm text-[#475569] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#3B4FE4]" />
                <span>Thinking through your goals...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Quick prompts */}
        <div className="px-4 sm:px-6 pb-3 flex gap-2 overflow-x-auto no-scrollbar border-t border-[#F1F5F9] pt-3">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              disabled={loading}
              onClick={() => sendMessage(q)}
              className="px-3.5 py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#DCE4FF] text-[#1E2A78] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="p-4 sm:p-5 bg-[#F8FAFF] border-t border-[#E2E8F0] flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about your learning plan..."
            className="flex-1 min-h-[44px] px-4 rounded-2xl bg-white border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="min-h-[44px] min-w-[44px] px-4 rounded-2xl bg-[#3B4FE4] hover:bg-[#2B3BC4] disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
