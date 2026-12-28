import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  LogOut,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  Lock,
} from "lucide-react";
import { api } from "../utils/api.ts";

interface AdminPortalViewProps {
  onBack: () => void;
  onToast: (msg: string) => void;
}

interface AdminOverviewData {
  session: { role: string; actor: string; expiresAt: number };
  config: {
    defaultModel: "gemini-helium" | "gemini-3.5-flash-lite";
    goalSystemPrompt: string;
    coachSystemPrompt: string;
    ethicsGuardrailNote: string;
    allowUserResourceSubmissions: boolean;
    strictLicenseVerification: boolean;
    updatedAt: string;
  };
  resourceQueue: Array<{
    id: string;
    title: string;
    creator: string;
    platform: string;
    url: string;
    category: string;
    format: string;
    license: string;
    verificationEvidence: string;
    attribution: string;
    ownershipClass: string;
    lastVerifiedDate: string;
    status: "verified" | "pending" | "rejected";
    submittedBy: string;
    notes?: string;
  }>;
  rubrics: Array<{
    id: string;
    skill: string;
    description: string;
    criteria: Array<{ level: string; scoreRange: string; descriptor: string }>;
    updatedAt: string;
  }>;
  feedback: Array<{
    id: string;
    timestamp: string;
    userName: string;
    category: string;
    message: string;
    status: "open" | "reviewed" | "resolved";
  }>;
  auditLogs: Array<{
    id: string;
    timestamp: string;
    actor: string;
    role: string;
    action: string;
    target: string;
    detail: string;
  }>;
  aiCallStats: Record<string, number>;
}

type AdminTab = "analytics" | "resources" | "ai" | "rubrics" | "feedback" | "audit";

export function AdminPortalView({ onBack, onToast }: AdminPortalViewProps) {
  const [status, setStatus] = useState<{
    envConfigured: boolean;
    needsClaim: boolean;
    claimed: boolean;
  } | null>(null);
  const [token, setToken] = useState<string | null>(null); // Strictly held in React memory
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<AdminTab>("analytics");

  const [actor, setActor] = useState("Admin User");
  const [role, setRole] = useState("super_admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [configDraft, setConfigDraft] = useState<AdminOverviewData["config"] | null>(null);

  useEffect(() => {
    api
      .adminStatus()
      .then((res) => setStatus(res))
      .catch((err) => setError((err as Error).message || "Could not check admin status."));
  }, []);

  const loadOverview = async (sessionToken: string) => {
    const data = await api.adminOverview<AdminOverviewData>(sessionToken);
    setOverview(data);
    setConfigDraft(data.config);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminClaim(password, actor || "Owner Admin");
      setToken(res.token);
      setPassword("");
      setStatus({ envConfigured: false, needsClaim: false, claimed: true });
      await loadOverview(res.token);
      onToast("Admin password claimed and session opened.");
    } catch (err) {
      setError((err as Error).message || "Could not claim admin password.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminLogin(password, role, actor || "Administrator");
      setToken(res.token);
      setPassword("");
      await loadOverview(res.token);
      onToast(`Signed in as ${res.role}.`);
    } catch (err) {
      setError((err as Error).message || "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await api.adminLogout(token).catch(() => {});
    }
    setToken(null);
    setOverview(null);
    onToast("Signed out of Admin Portal.");
  };

  const handleSaveConfig = async () => {
    if (!token || !configDraft) return;
    setLoading(true);
    setError(null);
    try {
      await api.adminUpdateConfig(configDraft as unknown as Record<string, unknown>, token);
      await loadOverview(token);
      onToast("AI prompt and licensing settings saved.");
    } catch (err) {
      setError((err as Error).message || "Could not save configuration.");
    } finally {
      setLoading(false);
    }
  };

  const handleResourceDecision = async (id: string, nextStatus: "verified" | "rejected") => {
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateResource(id, { status: nextStatus }, token);
      await loadOverview(token);
      onToast(`Resource marked ${nextStatus}.`);
    } catch (err) {
      setError((err as Error).message || "Permission denied or validation error.");
    }
  };

  const handleFeedbackStatus = async (id: string, nextStatus: string) => {
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateFeedback(id, nextStatus, token);
      await loadOverview(token);
      onToast(`Feedback marked ${nextStatus}.`);
    } catch (err) {
      setError((err as Error).message || "Could not update feedback.");
    }
  };

  // Auth Gate (Claim or Login)
  if (!token || !overview) {
    return (
      <div className="max-w-md mx-auto py-8 space-y-6 animate-fade-slide-up">
        <div className="bg-white rounded-3xl border border-[#DCE3F5] shadow-sm p-7 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#3B4FE4] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              {status?.needsClaim ? "Set Up Admin Access" : "Admin Portal Sign-In"}
            </h1>
            <p className="text-xs text-[#475569] leading-relaxed">
              {status?.needsClaim
                ? "No environment admin passcode is set yet. Claim your initial admin password now (stored securely on the server)."
                : "Sign in with your administrator role and password."}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!status ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-5 h-5 animate-spin text-[#3B4FE4]" />
            </div>
          ) : status.needsClaim ? (
            <form onSubmit={handleClaim} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Your admin display name</span>
                <input
                  required
                  value={actor}
                  onChange={(e) => setActor(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Choose admin password (8+ chars)</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
                />
              </label>
              <button
                disabled={loading}
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? "Saving..." : "Claim Admin Access"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Administrator name</span>
                <input
                  required
                  value={actor}
                  onChange={(e) => setActor(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Role</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
                >
                  <option value="super_admin">Super Administrator</option>
                  <option value="content_admin">Content & Licensing Administrator</option>
                  <option value="assessment_admin">Assessment Administrator</option>
                  <option value="support_admin">Support Administrator</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Password</span>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
                />
              </label>
              <button
                disabled={loading}
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {loading ? "Verifying..." : "Sign In"}
              </button>
            </form>
          )}

          <button
            onClick={onBack}
            className="w-full text-center text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            ← Return to SwayamSetu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
            <ShieldCheck className="w-4 h-4" />
            <span>Authenticated · {overview.session.role}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Administrator Governance Portal
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLogout}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#DCE3F5] text-xs font-semibold text-[#334155] flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 p-1 bg-white border border-[#E2E8F0] rounded-xl w-fit">
        {(
          [
            ["analytics", "Analytics"],
            ["resources", "Resource Licensing"],
            ["ai", "AI Config"],
            ["rubrics", "Rubrics"],
            ["feedback", "Feedback"],
            ["audit", "Audit Logs"],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === id ? "bg-[#3B4FE4] text-white" : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "analytics" && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(overview.aiCallStats).map(([key, val]) => (
            <div key={key} className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
              <div className="text-xs text-[#64748B] capitalize">{key.replace(/([A-Z])/g, " $1")}</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] mt-1">
                {val}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "resources" && (
        <div className="space-y-3">
          {overview.resourceQueue.map((r) => (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-wrap items-start justify-between gap-4"
            >
              <div className="space-y-1 flex-1 min-w-[240px]">
                <div className="text-xs font-medium text-[#475569]">
                  {r.platform} · {r.category} · {r.status.toUpperCase()}
                </div>
                <div className="font-display font-bold text-base text-[#0F172A]">{r.title}</div>
                <div className="text-xs text-[#334155]">
                  Creator: {r.creator} · License: <strong>{r.license}</strong>
                </div>
                <div className="text-xs text-[#64748B]">Evidence: {r.verificationEvidence}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleResourceDecision(r.id, "verified")}
                  className="px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve</span>
                </button>
                <button
                  onClick={() => handleResourceDecision(r.id, "rejected")}
                  className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "ai" && configDraft && (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-4 max-w-3xl">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Active server AI model</span>
            <select
              value={configDraft.defaultModel}
              onChange={(e) =>
                setConfigDraft({
                  ...configDraft,
                  defaultModel: e.target.value as "gemini-helium" | "gemini-3.5-flash-lite",
                })
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            >
              <option value="gemini-helium">gemini-helium (Recommended)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast / Lite)</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Goal interpretation system prompt</span>
            <textarea
              rows={3}
              value={configDraft.goalSystemPrompt}
              onChange={(e) => setConfigDraft({ ...configDraft, goalSystemPrompt: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">AI Coach system prompt</span>
            <textarea
              rows={3}
              value={configDraft.coachSystemPrompt}
              onChange={(e) => setConfigDraft({ ...configDraft, coachSystemPrompt: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-[#334155]">
            <input
              type="checkbox"
              checked={configDraft.strictLicenseVerification}
              onChange={(e) =>
                setConfigDraft({ ...configDraft, strictLicenseVerification: e.target.checked })
              }
              className="accent-[#3B4FE4]"
            />
            <span>Enforce strict licence verification evidence before approving resources</span>
          </label>
          <button
            disabled={loading}
            onClick={handleSaveConfig}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-[#3B4FE4] text-white text-xs font-bold cursor-pointer"
          >
            Save Configuration
          </button>
        </div>
      )}

      {tab === "rubrics" && (
        <div className="grid md:grid-cols-2 gap-4">
          {overview.rubrics.map((rub) => (
            <div key={rub.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
              <div className="font-display font-bold text-base text-[#0F172A]">{rub.skill}</div>
              <p className="text-xs text-[#475569]">{rub.description}</p>
              <div className="space-y-1.5 text-xs">
                {rub.criteria.map((c) => (
                  <div key={c.level} className="p-2 rounded-lg bg-[#F8FAFF]">
                    <strong>{c.level} ({c.scoreRange}):</strong> {c.descriptor}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "feedback" && (
        <div className="space-y-3">
          {overview.feedback.map((fb) => (
            <div
              key={fb.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs text-[#64748B]">
                  {fb.userName} · {fb.category} · {fb.status}
                </div>
                <p className="text-sm text-[#0F172A] mt-0.5">{fb.message}</p>
              </div>
              <div className="flex gap-1.5">
                {["open", "reviewed", "resolved"].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleFeedbackStatus(fb.id, st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      fb.status === st ? "bg-[#3B4FE4] text-white" : "bg-[#F8FAFF] text-[#475569]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
          {overview.auditLogs.map((log) => (
            <div key={log.id} className="p-4 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-semibold text-[#3B4FE4]">{log.action}</span>{" "}
                <span className="text-[#0F172A] font-medium">{log.detail}</span>
              </div>
              <div className="font-mono tabular-nums text-[#64748B]">
                {log.actor} ({log.role}) · {log.timestamp.slice(0, 16).replace("T", " ")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
