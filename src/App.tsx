/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import {
  AppState,
  ArenaChallenge,
  AssessmentEvaluation,
  AssessmentScenario,
  NavSection,
} from "./types.ts";
import {
  clearPersonalState,
  loadActiveMode,
  loadAppState,
  resetDemoState,
  saveAppState,
} from "./utils/storage.ts";
import { getTodayIso } from "./utils/url.ts";
import { WelcomeScreen } from "./components/WelcomeScreen.tsx";
import { OnboardingFlow } from "./components/OnboardingFlow.tsx";
import { AppShell } from "./components/AppShell.tsx";
import { HomeView } from "./components/HomeView.tsx";
import { GoalsView } from "./components/GoalsView.tsx";
import { CalendarView } from "./components/CalendarView.tsx";
import { ResourceLibraryView } from "./components/ResourceLibraryView.tsx";
import { BrainArenaView } from "./components/BrainArenaView.tsx";
import { AssessmentsView } from "./components/AssessmentsView.tsx";
import { ProgressView } from "./components/ProgressView.tsx";
import { CoachView } from "./components/CoachView.tsx";
import { SettingsView } from "./components/SettingsView.tsx";
import { AdminPortalView } from "./components/AdminPortalView.tsx";
import { PrivacyPolicyView } from "./components/PrivacyPolicyView.tsx";
import { DeleteAccountView } from "./components/DeleteAccountView.tsx";
import { OfflineIndicator } from "./components/OfflineIndicator.tsx";

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState(loadActiveMode()));
  const [activeSection, setActiveSection] = useState<NavSection>("home");
  const [screen, setScreen] = useState<
    "welcome" | "onboarding" | "app" | "admin" | "privacy" | "delete-account"
  >(() => {
    if (typeof window !== "undefined") {
      const p = window.location.pathname.replace(/\/+$/, "");
      if (p === "/delete-account") return "delete-account";
      if (p === "/privacy") return "privacy";
    }
    const initial = loadAppState(loadActiveMode());
    if (initial.hasCompletedOnboarding) return "app";
    if (initial.onboardingStep > 0) return "onboarding";
    return "welcome";
  });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  };

  const bumpStreakIfNeeded = (prev: AppState): { streakDays: number; lastActiveDate: string } => {
    const today = getTodayIso();
    if (prev.lastActiveDate === today) {
      return { streakDays: Math.max(1, prev.streakDays), lastActiveDate: today };
    }
    return { streakDays: prev.streakDays + 1, lastActiveDate: today };
  };

  const handleCompleteActivity = (activityId: string) => {
    setState((prev) => {
      const target = prev.activities.find((a) => a.id === activityId);
      if (!target) return prev;
      const nowCompleted = !target.completed;
      const activities = prev.activities.map((a) =>
        a.id === activityId
          ? {
              ...a,
              completed: nowCompleted,
              completedAt: nowCompleted ? new Date().toISOString() : undefined,
            }
          : a
      );
      const completedCount = activities.filter((a) => a.completed).length;
      const streak = nowCompleted
        ? bumpStreakIfNeeded(prev)
        : { streakDays: prev.streakDays, lastActiveDate: prev.lastActiveDate };
      const xpDelta = nowCompleted ? 40 : -40;
      const badges = new Set(prev.unlockedBadgeIds);
      if (completedCount >= 5) badges.add("open_explorer");
      if (streak.streakDays >= 7) badges.add("streak_7");
      if (streak.streakDays >= 12) badges.add("streak_12");

      return {
        ...prev,
        activities,
        xp: Math.max(0, prev.xp + xpDelta),
        streakDays: streak.streakDays,
        lastActiveDate: streak.lastActiveDate,
        unlockedBadgeIds: Array.from(badges),
      };
    });
    showToast("Learning activity status saved.");
  };

  const handleMarkLinkOpened = (activityId: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((a) =>
        a.id === activityId ? { ...a, linkOpened: true } : a
      ),
    }));
  };

  const handleCompleteChallenge = ({
    challenge,
    score,
    passed,
  }: {
    challenge: ArenaChallenge;
    score: number;
    passed: boolean;
  }) => {
    setState((prev) => {
      const xpEarned = passed ? challenge.xpReward : Math.round(challenge.xpReward * 0.4);
      const streak = bumpStreakIfNeeded(prev);
      const badges = new Set(prev.unlockedBadgeIds);
      badges.add("quick_learner");
      if (streak.streakDays >= 7) badges.add("streak_7");
      const currentSkill = prev.skillScores[challenge.skillTag] ?? 60;
      const nextSkill = Math.min(99, Math.round(currentSkill * 0.75 + score * 0.25));

      return {
        ...prev,
        xp: prev.xp + xpEarned,
        streakDays: streak.streakDays,
        lastActiveDate: streak.lastActiveDate,
        unlockedBadgeIds: Array.from(badges),
        skillScores: { ...prev.skillScores, [challenge.skillTag]: nextSkill },
        challengeAttempts: [
          {
            id: `ca-${Date.now()}`,
            challengeId: challenge.id,
            title: challenge.title,
            category: challenge.category,
            skillTag: challenge.skillTag,
            score,
            xpEarned,
            passed,
            completedAt: new Date().toISOString(),
          },
          ...prev.challengeAttempts,
        ],
      };
    });
  };

  const handleSaveAssessment = (scenario: AssessmentScenario, evaluation: AssessmentEvaluation) => {
    setState((prev) => {
      const streak = bumpStreakIfNeeded(prev);
      const badges = new Set(prev.unlockedBadgeIds);
      if (evaluation.overallScore >= 80) badges.add("critical_mind");
      if (evaluation.skillScores.some((s) => s.skill.toLowerCase().includes("ethic") && s.score >= 80)) {
        badges.add("ethical_leader");
      }
      const nextSkills = { ...prev.skillScores };
      for (const s of evaluation.skillScores) {
        const cur = nextSkills[s.skill] ?? 60;
        nextSkills[s.skill] = Math.min(99, Math.round(cur * 0.65 + s.score * 0.35));
      }

      return {
        ...prev,
        xp: prev.xp + 120,
        streakDays: streak.streakDays,
        lastActiveDate: streak.lastActiveDate,
        unlockedBadgeIds: Array.from(badges),
        skillScores: nextSkills,
        assessmentAttempts: [
          {
            id: `aa-${Date.now()}`,
            scenarioId: scenario.id,
            title: scenario.title,
            type: scenario.type,
            domain: scenario.domain,
            date: getTodayIso(),
            evaluation,
          },
          ...prev.assessmentAttempts,
        ],
      };
    });
  };

  const handleSwitchMode = (mode: "personal" | "demo") => {
    const loaded = loadAppState(mode);
    setState(loaded);
    setActiveSection("home");
    setScreen(loaded.hasCompletedOnboarding ? "app" : mode === "demo" ? "app" : "onboarding");
    showToast(
      mode === "demo"
        ? "Opened Demo Mode (Akash Joshi) — your personal data stays separate."
        : "Switched to your personal local profile."
    );
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState();
    setState(fresh);
    showToast("Demo data reset cleanly.");
  };

  const handleClearPersonal = () => {
    const cleared = clearPersonalState();
    setState(cleared);
    setScreen("welcome");
    showToast("Personal browser data cleared.");
  };

  const handleImportState = (imported: AppState) => {
    setState({ ...imported, mode: state.mode });
    if (imported.hasCompletedOnboarding) setScreen("app");
  };

  const toastEl = toast ? (
    <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-3 rounded-2xl bg-[#0F1B4C] text-white text-xs sm:text-sm font-medium shadow-xl border border-white/15 animate-fade-slide-up no-print">
      {toast}
    </div>
  ) : null;

  const navigateHomeFromPublicPage = () => {
    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    setScreen(state.hasCompletedOnboarding ? "app" : "welcome");
  };

  if (screen === "delete-account") {
    return (
      <>
        <DeleteAccountView
          standalone
          onBack={navigateHomeFromPublicPage}
          onLocalDataCleared={() => {
            const cleared = clearPersonalState();
            setState(cleared);
            showToast("Personal browser data cleared.");
          }}
        />
        <OfflineIndicator />
        {toastEl}
      </>
    );
  }

  if (screen === "privacy") {
    return (
      <>
        <PrivacyPolicyView
          standalone
          onBack={navigateHomeFromPublicPage}
          onOpenDeleteAccount={() => {
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", "/delete-account");
            }
            setScreen("delete-account");
          }}
        />
        <OfflineIndicator />
        {toastEl}
      </>
    );
  }

  if (screen === "admin") {
    return (
      <div className="min-h-screen bg-[#F3F6FF] p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">
          <AdminPortalView
            onBack={() => setScreen(state.hasCompletedOnboarding ? "app" : "welcome")}
            onToast={showToast}
          />
        </div>
        <OfflineIndicator />
        {toastEl}
      </div>
    );
  }

  if (screen === "welcome") {
    return (
      <>
        <WelcomeScreen
          onStartOnboarding={() => {
            updateState((prev) => ({ ...prev, mode: "personal", onboardingStep: 1 }));
            setScreen("onboarding");
          }}
          onStartDemo={() => handleSwitchMode("demo")}
          onOpenAdmin={() => setScreen("admin")}
          onOpenPrivacy={() => {
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", "/privacy");
            }
            setScreen("privacy");
          }}
          onOpenDeleteAccount={() => {
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", "/delete-account");
            }
            setScreen("delete-account");
          }}
        />
        <OfflineIndicator />
        {toastEl}
      </>
    );
  }

  if (screen === "onboarding") {
    return (
      <>
        <OnboardingFlow
          state={state}
          onUpdate={updateState}
          onFinish={() => {
            setActiveSection("home");
            setScreen("app");
          }}
          onBackToWelcome={() => setScreen("welcome")}
          onToast={showToast}
        />
        {toastEl}
      </>
    );
  }

  return (
    <>
      <AppShell
        state={state}
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onSwitchMode={handleSwitchMode}
      >
        {activeSection === "home" && (
          <HomeView
            state={state}
            onNavigate={setActiveSection}
            onCompleteActivity={handleCompleteActivity}
            onMarkLinkOpened={handleMarkLinkOpened}
          />
        )}
        {activeSection === "goals" && (
          <GoalsView
            state={state}
            onUpdate={updateState}
            onReopenOnboarding={() => {
              updateState((prev) => ({ ...prev, onboardingStep: 3 }));
              setScreen("onboarding");
            }}
            onToast={showToast}
          />
        )}
        {activeSection === "calendar" && (
          <CalendarView
            state={state}
            onUpdate={updateState}
            onCompleteActivity={handleCompleteActivity}
            onMarkLinkOpened={handleMarkLinkOpened}
            onNavigate={setActiveSection}
            onToast={showToast}
          />
        )}
        {activeSection === "library" && (
          <ResourceLibraryView
            userName={state.profile.fullName}
            onToast={showToast}
          />
        )}
        {activeSection === "arena" && (
          <BrainArenaView
            state={state}
            onCompleteChallenge={handleCompleteChallenge}
            onToast={showToast}
          />
        )}
        {activeSection === "assessments" && (
          <AssessmentsView
            state={state}
            onSaveAttempt={handleSaveAssessment}
            onToast={showToast}
          />
        )}
        {activeSection === "progress" && (
          <ProgressView state={state} onUpdate={updateState} onToast={showToast} />
        )}
        {activeSection === "coach" && (
          <CoachView state={state} onUpdate={updateState} onToast={showToast} />
        )}
        {activeSection === "settings" && (
          <SettingsView
            state={state}
            onUpdate={updateState}
            onSwitchMode={handleSwitchMode}
            onResetDemo={handleResetDemo}
            onClearPersonal={handleClearPersonal}
            onImportState={handleImportState}
            onNavigate={setActiveSection}
            onToast={showToast}
          />
        )}
        {activeSection === "privacy" && (
          <PrivacyPolicyView
            onBack={() => setActiveSection("home")}
            onOpenDeleteAccount={() => setActiveSection("delete-account")}
          />
        )}
        {activeSection === "delete-account" && (
          <DeleteAccountView
            onBack={() => setActiveSection("settings")}
            onLocalDataCleared={() => {
              const cleared = clearPersonalState();
              setState(cleared);
              showToast("Personal browser data cleared.");
            }}
          />
        )}
        {activeSection === "admin" && (
          <AdminPortalView
            onBack={() => setActiveSection("home")}
            onToast={showToast}
          />
        )}
      </AppShell>
      <OfflineIndicator />
      {toastEl}
    </>
  );
}
