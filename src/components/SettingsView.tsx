import React, { useState } from "react";
import {
  Download,
  Upload,
  Trash2,
  Shield,
  RefreshCw,
  Send,
  UserCog,
  FileText,
} from "lucide-react";
import { AppState, NavSection } from "../types.ts";
import { AVATAR_PRESETS, LearnerAvatar } from "./Artwork.tsx";
import { PWAInstallButton } from "./PWAInstallButton.tsx";
import { api } from "../utils/api.ts";

interface SettingsViewProps {
  state: AppState;
  onUpdate: (updater: (prev: AppState) => AppState) => void;
  onSwitchMode: (mode: "personal" | "demo") => void;
  onResetDemo: () => void;
  onClearPersonal: () => void;
  onImportState: (imported: AppState) => void;
  onNavigate: (section: NavSection) => void;
  onToast: (msg: string) => void;
}

export function SettingsView({
  state,
  onUpdate,
  onSwitchMode,
  onResetDemo,
  onClearPersonal,
  onImportState,
  onNavigate,
  onToast,
}: SettingsViewProps) {
  const [fbMessage, setFbMessage] = useState("");
  const [fbCategory, setFbCategory] = useState("General");
  const [sendingFb, setSendingFb] = useState(false);

  const updateProfile = (patch: Partial<AppState["profile"]>) => {
    onUpdate((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swayamsetu-${state.mode}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast("Exported your SwayamSetu data backup.");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed || typeof parsed !== "object" || !parsed.profile) {
          throw new Error("Invalid backup format.");
        }
        onImportState(parsed);
        onToast("Backup imported successfully.");
      } catch {
        onToast("Could not read backup file. Please choose a valid SwayamSetu JSON export.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbMessage.trim()) return;
    setSendingFb(true);
    try {
      await api.submitFeedback({
        userName: state.profile.fullName || "Learner",
        category: fbCategory,
        message: fbMessage.trim(),
      });
      setFbMessage("");
      onToast("Thank you! Your feedback has been sent to the Admin Queue.");
    } catch (err) {
      onToast((err as Error).message || "Could not send feedback.");
    } finally {
      setSendingFb(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Profile & Settings
        </h1>
        <p className="text-sm text-[#475569] mt-0.5">
          Manage personal details, accessibility, local privacy backups, demo mode, and administrator access.
        </p>
      </div>

      {/* Profile Summary & Edit */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <LearnerAvatar avatarId={state.profile.avatarId} sizeClass="w-16 h-16" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {state.profile.fullName || "Explorer"}
              </h2>
              <p className="text-xs text-[#64748B]">
                {state.mode === "demo" ? "Demo Mode (Akash Joshi)" : "Personal Local Account"} ·{" "}
                {state.profile.preferredLanguage}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {AVATAR_PRESETS.map((av) => (
              <button
                key={av.id}
                onClick={() => updateProfile({ avatarId: av.id })}
                className={`w-7 h-7 rounded-full bg-gradient-to-br ${av.bg} border-2 cursor-pointer ${
                  state.profile.avatarId === av.id ? "border-[#0F172A]" : "border-white"
                }`}
                aria-label={`Choose ${av.label}`}
              />
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Full name</span>
            <input
              type="text"
              value={state.profile.fullName}
              onChange={(e) => updateProfile({ fullName: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Occupation</span>
            <input
              type="text"
              value={state.profile.occupation}
              onChange={(e) => updateProfile({ occupation: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Daily learning minutes</span>
            <input
              type="number"
              min={15}
              max={240}
              value={state.profile.dailyMinutes}
              onChange={(e) =>
                updateProfile({ dailyMinutes: Math.max(15, Math.min(240, Number(e.target.value) || 45)) })
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Language</span>
            <select
              value={state.profile.preferredLanguage}
              onChange={(e) => updateProfile({ preferredLanguage: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
              <option value="German">German</option>
            </select>
          </label>
        </div>
      </section>

      {/* Notifications & Accessibility */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Preferences & Accessibility</h2>
        <div className="divide-y divide-[#F1F5F9]">
          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">Gentle reminders</div>
              <div className="text-xs text-[#64748B]">Daily learning prompt at {state.profile.reminderTime}</div>
            </div>
            <input
              type="checkbox"
              checked={state.profile.notificationsEnabled}
              onChange={(e) => updateProfile({ notificationsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#3B4FE4]"
            />
          </label>
          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">High contrast mode</div>
              <div className="text-xs text-[#64748B]">Boosts visual contrast across cards and text</div>
            </div>
            <input
              type="checkbox"
              checked={state.profile.highContrast}
              onChange={(e) => updateProfile({ highContrast: e.target.checked })}
              className="w-4 h-4 accent-[#3B4FE4]"
            />
          </label>
          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">Reduced motion</div>
              <div className="text-xs text-[#64748B]">Minimizes interface transitions</div>
            </div>
            <input
              type="checkbox"
              checked={state.profile.reducedMotion}
              onChange={(e) => updateProfile({ reducedMotion: e.target.checked })}
              className="w-4 h-4 accent-[#3B4FE4]"
            />
          </label>
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">Text size</div>
              <div className="text-xs text-[#64748B]">Adjust reading scale</div>
            </div>
            <select
              value={state.profile.fontScale}
              onChange={(e) =>
                updateProfile({ fontScale: e.target.value as AppState["profile"]["fontScale"] })
              }
              className="px-3 py-1.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs font-semibold"
            >
              <option value="normal">Standard</option>
              <option value="lg">Large</option>
              <option value="xl">Extra Large</option>
            </select>
          </div>
        </div>
      </section>

      {/* Data Privacy, Mode Switching & Backup */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Privacy, Demo Mode & Local Data</h2>
        <p className="text-xs text-[#475569] leading-relaxed">
          Your personal profile, goals, notes, and progress are stored locally inside this browser. Export a JSON backup anytime to move or preserve your records.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => onSwitchMode(state.mode === "demo" ? "personal" : "demo")}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EEF2FF] text-[#1E2A78] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <UserCog className="w-4 h-4" />
            <span>{state.mode === "demo" ? "Switch to Personal Profile" : "Explore Demo Profile (Akash)"}</span>
          </button>

          {state.mode === "demo" && (
            <button
              onClick={onResetDemo}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-[#334155] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}

          <button
            onClick={handleExport}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON Backup</span>
          </button>

          <label className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#DCE3F5] text-[#334155] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-[#F8FAFF]">
            <Upload className="w-3.5 h-3.5" />
            <span>Import Backup</span>
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>

          {state.mode === "personal" && (
            <button
              onClick={onClearPersonal}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Personal Data</span>
            </button>
          )}
          <button
            onClick={() => onNavigate("privacy")}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#DCE3F5] text-[#334155] text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-[#F8FAFF]"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Read Privacy Policy</span>
          </button>

          <button
            onClick={() => onNavigate("delete-account")}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-red-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Account &amp; Data</span>
          </button>

          <PWAInstallButton variant="light" />
        </div>
      </section>

      {/* Feedback Form */}
      <form
        onSubmit={handleFeedback}
        className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-3"
      >
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Share Feedback</h2>
        <div className="flex flex-wrap gap-2">
          <select
            value={fbCategory}
            onChange={(e) => setFbCategory(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs font-semibold"
          >
            <option>General</option>
            <option>Resource Library</option>
            <option>Brain Arena</option>
            <option>Assessments</option>
            <option>Calendar</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={fbMessage}
          onChange={(e) => setFbMessage(e.target.value)}
          placeholder="Tell us what works well or what open resources you'd like added..."
          className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
        />
        <button
          type="submit"
          disabled={sendingFb || !fbMessage.trim()}
          className="min-h-[40px] px-5 py-2 rounded-xl bg-[#3B4FE4] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sendingFb ? "Sending..." : "Send Feedback"}</span>
        </button>
      </form>

      {/* Admin Portal Launcher */}
      <section className="rounded-3xl bg-gradient-to-r from-[#0F1B4C] to-[#1E2A78] text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-[#FDE68A]">
            <Shield className="w-4 h-4" />
            <span>Administrator Portal</span>
          </div>
          <p className="text-xs text-blue-100/85">
            Protected governance dashboard for licensing verification, AI prompt settings, rubrics, feedback, and audit logs.
          </p>
        </div>
        <button
          onClick={() => onNavigate("admin")}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0F172A] text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          Open Admin Portal
        </button>
      </section>
    </div>
  );
}
