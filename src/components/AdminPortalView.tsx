import React, { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  ShieldCheck,
  LogOut,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  Lock,
  Users,
  Flag,
} from "lucide-react";
import { auth, getFirebaseIdToken, logOutFirebase, signInWithGoogle } from "../lib/firebase.ts";
import { api } from "../utils/api.ts";

interface AdminPortalViewProps {
  onBack: () => void;
  onToast: (msg: string) => void;
}

interface AdminUserRow {
  id: number;
  email: string;
  displayName: string;
  role: string;
  createdAt: string;
}

interface AdminOverviewData {
  session: { uid: string; email: string; actor: string; role: string };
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
  aiReports: Array<{
    id: string;
    timestamp: string;
    feature: string;
    reason: string;
    reportedText: string;
    userComment: string;
    userName: string;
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
  users: AdminUserRow[];
}

type AdminTab =
  | "analytics"
  | "resources"
  | "ai"
  | "rubrics"
  | "feedback"
  | "reports"
  | "users"
  | "audit";

const ROLE_OPTIONS = [
  { value: "super_admin", label: "Super Administrator" },
  { value: "content_admin", label: "Content & Licensing" },
  { value: "assessment_admin", label: "Assessment Admin" },
  { value: "support_admin", label: "Support Admin" },
  { value: "user", label: "Standard Learner (No Admin)" },
];

export function AdminPortalView({ onBack, onToast }: AdminPortalViewProps) {
  const [status, setStatus] = useState<{
    authMode: string;
    ownerEmailHint: string;
    openFirstRunClaim: boolean;
  } | null>(null);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<AdminTab>("analytics");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<AdminOverviewData["config"] | null>(null);
  const [editingRubricId, setEditingRubricId] = useState<string | null>(null);
  const [rubricDraft, setRubricDraft] = useState("");

  useEffect(() => {
    api
      .adminStatus()
      .then((res) => setStatus(res))
      .catch(() => setStatus(null));
  }, []);

  const loadOverviewWithToken = useCallback(async () => {
    const token = await getFirebaseIdToken();
    if (!token) {
      setOverview(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.adminOverview<AdminOverviewData>(token);
      setOverview(data);
      setConfigDraft(data.config);
    } catch (err) {
      setOverview(null);
      setError((err as Error).message || "Your account does not have administrator access.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        void loadOverviewWithToken();
      } else {
        setOverview(null);
        setError(null);
      }
    });
    return () => unsub();
  }, [loadOverviewWithToken]);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = (err as Error).message || "Google sign-in was cancelled or failed.";
      if (!msg.includes("popup-closed-by-user")) {
        setError(msg);
      }
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logOutFirebase().catch(() => {});
    setOverview(null);
    setError(null);
    onToast("Signed out of Admin Portal.");
  };

  const handleSaveConfig = async () => {
    if (!configDraft) return;
    const token = await getFirebaseIdToken();
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      await api.adminUpdateConfig(configDraft as unknown as Record<string, unknown>, token);
      await loadOverviewWithToken();
      onToast("AI prompt and licensing settings saved.");
    } catch (err) {
      setError((err as Error).message || "Could not save configuration.");
    } finally {
      setLoading(false);
    }
  };

  const handleResourceDecision = async (id: string, nextStatus: "verified" | "rejected") => {
    const token = await getFirebaseIdToken();
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateResource(id, { status: nextStatus }, token);
      await loadOverviewWithToken();
      onToast(`Resource marked ${nextStatus}.`);
    } catch (err) {
      setError((err as Error).message || "Permission denied or validation error.");
    }
  };

  const handleFeedbackStatus = async (id: string, nextStatus: string) => {
    const token = await getFirebaseIdToken();
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateFeedback(id, nextStatus, token);
      await loadOverviewWithToken();
      onToast(`Feedback marked ${nextStatus}.`);
    } catch (err) {
      setError((err as Error).message || "Could not update feedback.");
    }
  };

  const handleAiReportStatus = async (id: string, nextStatus: string) => {
    const token = await getFirebaseIdToken();
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateAiReport(id, nextStatus, token);
      await loadOverviewWithToken();
      onToast(`AI report marked ${nextStatus}.`);
    } catch (err) {
      setError((err as Error).message || "Could not update AI report.");
    }
  };

  const handleSaveRubric = async (id: string) => {
    const token = await getFirebaseIdToken();
    if (!token || !rubricDraft.trim()) return;
    setError(null);
    try {
      await api.adminUpdateRubric(id, rubricDraft.trim(), token);
      setEditingRubricId(null);
      await loadOverviewWithToken();
      onToast("Evaluation rubric updated.");
    } catch (err) {
      setError((err as Error).message || "Could not update rubric.");
    }
  };

  const handleRoleChange = async (userId: number, nextRole: string) => {
    const token = await getFirebaseIdToken();
    if (!token) return;
    setError(null);
    try {
      await api.adminUpdateUserRole(userId, nextRole, token);
      await loadOverviewWithToken();
      onToast("Administrator role updated.");
    } catch (err) {
      setError((err as Error).message || "Could not update user role.");
    }
  };

  // Google Auth Gate
  if (!authReady || !fbUser || !overview) {
    return (
      <div className="max-w-md mx-auto py-8 space-y-6 animate-fade-slide-up">
        <div className="bg-white rounded-3xl border border-[#DCE3F5] shadow-sm p-7 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] text-[#3B4FE4] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              Administrator Sign-In
            </h1>
            <p className="text-xs text-[#475569] leading-relaxed">
              Protected by verified Google Sign-In. Only authorized owner and delegated admin accounts can access governance controls.
            </p>
            {status?.ownerEmailHint && (
              <p className="text-[11px] text-[#64748B] font-mono">
                Designated owner: {status.ownerEmailHint}
              </p>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!authReady || (fbUser && loading) ? (
            <div className="flex flex-col items-center gap-2 py-6 text-xs text-[#475569]">
              <Loader2 className="w-5 h-5 animate-spin text-[#3B4FE4]" />
              <span>Verifying administrator credentials...</span>
            </div>
          ) : fbUser && !overview ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs text-[#334155]">
                Signed in as <strong>{fbUser.email}</strong>
              </div>
              <button
                onClick={handleLogout}
                className="w-full min-h-[44px] rounded-xl bg-[#0F1B4C] hover:bg-[#1E2A78] text-white font-display font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out & Switch Account</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white font-display font-bold text-sm flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
              )}
              <span>Sign in with Google</span>
            </button>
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

  const isSuperAdmin = overview.session.role === "super_admin";

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#059669]">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {overview.session.email} · {overview.session.role}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Administrator Governance Portal
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs font-semibold text-[#334155] cursor-pointer"
          >
            Back to App
          </button>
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
            ["reports", `AI Reports (${overview.aiReports?.filter((r) => r.status === "open").length ?? 0})`],
            ...(isSuperAdmin ? ([["users", "Users & Roles"]] as [AdminTab, string][]) : []),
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
              <div className="text-xs text-[#64748B] capitalize">
                {key.replace(/([A-Z])/g, " $1")}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] mt-1">
                {val}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "resources" && (
        <div className="space-y-3">
          {overview.resourceQueue.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
              No resources in the verification queue yet.
            </div>
          ) : (
            overview.resourceQueue.map((r) => (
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
            ))
          )}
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
            <span className="text-xs font-semibold text-[#334155]">
              Goal interpretation system prompt
            </span>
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
              onChange={(e) =>
                setConfigDraft({ ...configDraft, coachSystemPrompt: e.target.value })
              }
              className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-[#334155]">
            <input
              type="checkbox"
              checked={configDraft.allowUserResourceSubmissions}
              onChange={(e) =>
                setConfigDraft({
                  ...configDraft,
                  allowUserResourceSubmissions: e.target.checked,
                })
              }
              className="accent-[#3B4FE4]"
            />
            <span>Allow learners to submit new free resources for review</span>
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
            disabled={loading || !isSuperAdmin}
            onClick={handleSaveConfig}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-[#3B4FE4] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Save Configuration
          </button>
        </div>
      )}

      {tab === "rubrics" && (
        <div className="grid md:grid-cols-2 gap-4">
          {overview.rubrics.map((rub) => (
            <div key={rub.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-display font-bold text-base text-[#0F172A]">{rub.skill}</div>
                <button
                  onClick={() => {
                    if (editingRubricId === rub.id) {
                      setEditingRubricId(null);
                    } else {
                      setEditingRubricId(rub.id);
                      setRubricDraft(rub.description);
                    }
                  }}
                  className="text-xs font-semibold text-[#3B4FE4] hover:underline cursor-pointer"
                >
                  {editingRubricId === rub.id ? "Cancel" : "Edit"}
                </button>
              </div>
              {editingRubricId === rub.id ? (
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={rubricDraft}
                    onChange={(e) => setRubricDraft(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs"
                  />
                  <button
                    onClick={() => handleSaveRubric(rub.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#3B4FE4] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Rubric
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#475569]">{rub.description}</p>
              )}
              <div className="space-y-1.5 text-xs">
                {rub.criteria.map((c) => (
                  <div key={c.level} className="p-2 rounded-lg bg-[#F8FAFF]">
                    <strong>
                      {c.level} ({c.scoreRange}):
                    </strong>{" "}
                    {c.descriptor}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "feedback" && (
        <div className="space-y-3">
          {overview.feedback.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
              No learner feedback submissions yet.
            </div>
          ) : (
            overview.feedback.map((fb) => (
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
            ))
          )}
        </div>
      )}

      {tab === "reports" && (
        <div className="space-y-3">
          {!overview.aiReports || overview.aiReports.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-sm text-[#64748B] flex items-center gap-2">
              <Flag className="w-4 h-4 text-[#94A3B8]" />
              <span>No reported AI responses yet.</span>
            </div>
          ) : (
            overview.aiReports.map((rep) => (
              <div
                key={rep.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-red-700">{rep.reason}</span>
                      <span className="text-[#64748B]">·</span>
                      <span className="font-medium text-[#3B4FE4]">{rep.feature}</span>
                      <span className="text-[#64748B]">·</span>
                      <span className="text-[#64748B]">
                        {rep.userName} · {rep.timestamp.slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {["open", "reviewed", "resolved"].map((st) => (
                      <button
                        key={st}
                        onClick={() => handleAiReportStatus(rep.id, st)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                          rep.status === st
                            ? "bg-[#3B4FE4] text-white"
                            : "bg-[#F8FAFF] text-[#475569]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs text-[#334155] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                  {rep.reportedText}
                </div>
                {rep.userComment && (
                  <p className="text-xs text-[#475569]">
                    <strong className="text-[#0F172A]">Reporter note:</strong> {rep.userComment}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "users" && isSuperAdmin && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
          <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#3B4FE4]" />
            <h2 className="font-display font-bold text-sm text-[#0F172A]">
              Authenticated Accounts & Role Assignments
            </h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFF] text-[#64748B] border-b border-[#E2E8F0]">
              <tr>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">First Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {overview.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5 font-mono text-[#0F172A]">{u.email}</td>
                  <td className="px-5 py-3.5 text-[#334155]">{u.displayName || "—"}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={u.role}
                      disabled={u.email.toLowerCase() === overview.session.email.toLowerCase()}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFF] border border-[#DCE3F5] text-xs font-semibold disabled:opacity-60"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5 font-mono tabular-nums text-[#64748B]">
                    {u.createdAt.slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
          {overview.auditLogs.length === 0 ? (
            <div className="p-6 text-sm text-[#64748B]">No audit entries recorded yet.</div>
          ) : (
            overview.auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-semibold text-[#3B4FE4]">{log.action}</span>{" "}
                  <span className="text-[#0F172A] font-medium">{log.detail}</span>
                </div>
                <div className="font-mono tabular-nums text-[#64748B]">
                  {log.actor} ({log.role}) · {log.timestamp.slice(0, 16).replace("T", " ")}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
