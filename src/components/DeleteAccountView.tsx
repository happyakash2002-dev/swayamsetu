import React, { useEffect, useState } from "react";
import { deleteUser, onAuthStateChanged, User } from "firebase/auth";
import {
  ArrowLeft,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  HardDrive,
  ShieldAlert,
  LogOut,
} from "lucide-react";
import { auth, getFirebaseIdToken, logOutFirebase, signInWithGoogle } from "../lib/firebase.ts";
import { api } from "../utils/api.ts";

interface DeleteAccountViewProps {
  onBack: () => void;
  onLocalDataCleared: () => void;
  standalone?: boolean;
}

export function DeleteAccountView({
  onBack,
  onLocalDataCleared,
  standalone = false,
}: DeleteAccountViewProps) {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [localDone, setLocalDone] = useState(false);
  const [accountDone, setAccountDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const handleClearLocalData = () => {
    setError(null);
    onLocalDataCleared();
    setLocalDone(true);
  };

  const handleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = (err as Error).message || "Google sign-in failed.";
      if (!msg.includes("popup-closed-by-user")) {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGoogleAccount = async () => {
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setError('Please type "DELETE" to confirm permanent account removal.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const currentUser = auth.currentUser;
      const token = await getFirebaseIdToken();
      if (!currentUser || !token) {
        throw new Error("Please sign in with Google first to delete your account.");
      }

      const result = await api.deleteAccount(token);

      if (result.clientDeleteRequired || !result.authDeleted) {
        try {
          await deleteUser(currentUser);
        } catch (clientErr) {
          const code = (clientErr as { code?: string })?.code || "";
          if (code === "auth/requires-recent-login") {
            throw new Error(
              "For security, please sign out and sign in with Google again, then confirm deletion."
            );
          }
          if (code !== "auth/user-not-found") {
            throw clientErr;
          }
        }
      } else {
        await logOutFirebase().catch(() => {});
      }

      onLocalDataCleared();
      setLocalDone(true);
      setAccountDone(true);
      setConfirmText("");
    } catch (err) {
      setError(
        (err as Error).message ||
          "Could not delete your account right now. Please sign in again and retry."
      );
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div className="space-y-6 animate-fade-slide-up max-w-3xl mx-auto">
      <div className="space-y-1">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4FE4] hover:text-[#2B3BC4] cursor-pointer mb-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to SwayamSetu</span>
        </button>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Delete Account &amp; Data
        </h1>
        <p className="text-xs sm:text-sm text-[#475569]">
          Permanent self-service deletion for both local learner data and Google-linked SwayamSetu accounts.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. Local browser learning data */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#3B4FE4] flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
              1. Delete Local Learning Data (This Device)
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              Removes your personal profile, three ambitions, roadmap, calendar, notes, challenge history, assessment results, and preferences stored in this browser. No sign-in is required.
            </p>
          </div>
        </div>

        {localDone ? (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Personal learning data in this browser has been permanently removed.</span>
          </div>
        ) : (
          <button
            onClick={handleClearLocalData}
            className="min-h-[42px] px-5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Local Browser Data</span>
          </button>
        )}
      </section>

      {/* 2. Google-linked account & server profile */}
      <section className="bg-white rounded-3xl border border-red-200/80 shadow-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
              2. Delete Google-Signed-In Account &amp; Server Profile
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              Permanently deletes your SwayamSetu authentication account, removes your email, display name, and role record from our PostgreSQL database, and clears local personal data on this device. This action cannot be undone.
            </p>
          </div>
        </div>

        {accountDone ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Your Google-linked SwayamSetu account and server profile have been permanently deleted.</span>
          </div>
        ) : !authReady ? (
          <div className="flex items-center gap-2 text-xs text-[#64748B] py-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#3B4FE4]" />
            <span>Checking sign-in status...</span>
          </div>
        ) : !fbUser ? (
          <div className="space-y-3">
            <p className="text-xs text-[#64748B]">
              If you previously signed in to SwayamSetu with Google (for example, to access the Admin Portal), sign in below to verify ownership and delete that account.
            </p>
            <button
              onClick={handleSignIn}
              disabled={busy}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F1B4C] hover:bg-[#1E2A78] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign in with Google to Delete Account</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#334155]">
                Signed in as <strong>{fbUser.email}</strong>
              </span>
              <button
                onClick={() => void logOutFirebase()}
                className="text-[#3B4FE4] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch account</span>
              </button>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#334155]">
                Type <span className="font-mono text-red-600">DELETE</span> to permanently delete your account
              </span>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full sm:max-w-xs min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-red-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-400"
              />
            </label>

            <button
              onClick={handleDeleteGoogleAccount}
              disabled={busy || confirmText.trim().toUpperCase() !== "DELETE"}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>Permanently Delete My Account</span>
            </button>
          </div>
        )}
      </section>

      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-2 text-xs text-[#475569] leading-relaxed">
        <h3 className="font-display font-bold text-sm text-[#0F172A]">
          What Is Retained?
        </h3>
        <p>
          Anonymized aggregate counters (such as total AI feature usage counts) and non-identifying security logs (which do not store your name, email, or personal learning content) may remain for platform stability and compliance. Publicly submitted feedback or open-license resource proposals are not tied to personal accounts.
        </p>
      </section>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[#F3F6FF] p-4 sm:p-8 lg:p-10">
        {content}
      </div>
    );
  }

  return content;
}
