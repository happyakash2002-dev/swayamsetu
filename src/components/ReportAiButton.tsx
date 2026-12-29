import React, { useState } from "react";
import { Flag, X, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { api } from "../utils/api.ts";

const REPORT_REASONS = [
  "Inaccurate or misleading",
  "Harmful or unsafe",
  "Biased or unfair",
  "Off-topic or unhelpful",
  "Copyright or attribution concern",
  "Privacy concern",
  "Other",
];

interface ReportAiButtonProps {
  feature: string;
  reportedText: string;
  userName?: string;
  onToast?: (msg: string) => void;
  variant?: "light" | "dark";
  className?: string;
}

export function ReportAiButton({
  feature,
  reportedText,
  userName = "Learner",
  onToast,
  variant = "light",
  className = "",
}: ReportAiButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reported, setReported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedText = reportedText.trim();
  if (!trimmedText) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.submitAiReport({
        feature,
        reason,
        reportedText: trimmedText.slice(0, 4000),
        userComment: comment.trim().slice(0, 800),
        userName: userName.trim() || "Learner",
      });
      setReported(true);
      setOpen(false);
      setComment("");
      onToast?.("Thank you. This AI response has been reported for review.");
    } catch (err) {
      setError((err as Error).message || "Could not submit your report right now.");
    } finally {
      setSubmitting(false);
    }
  };

  const buttonClasses =
    variant === "dark"
      ? "inline-flex items-center gap-1 text-[11px] font-medium text-blue-100/75 hover:text-[#FDE68A] transition-colors cursor-pointer"
      : "inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-red-600 transition-colors cursor-pointer";

  return (
    <>
      {reported ? (
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-medium no-print ${
            variant === "dark" ? "text-[#6EE7B7]" : "text-[#059669]"
          } ${className}`}
        >
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>Reported</span>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className={`${buttonClasses} no-print ${className}`}
        >
          <Flag className="w-3 h-3 shrink-0" />
          <span>Report response</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm no-print"
          onClick={() => !submitting && setOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-[#0F172A] rounded-3xl border border-[#DCE3F5] max-w-md w-full p-6 space-y-4 shadow-2xl text-left"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#0F172A]">
                  Report AI Response
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Source: <strong>{feature}</strong> · Sent to the administrator review queue.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-xl bg-[#F8FAFF] flex items-center justify-center cursor-pointer"
                aria-label="Close report dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#334155]">Why are you reporting this?</span>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                      reason === r
                        ? "bg-[#EEF2FF] border-[#3B4FE4] text-[#1E2A78] font-semibold"
                        : "bg-[#F8FAFF] border-[#E2E8F0] text-[#334155] hover:border-[#3B4FE4]/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name="ai-report-reason"
                      value={r}
                      checked={reason === r}
                      onChange={() => setReason(r)}
                      className="accent-[#3B4FE4]"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Reported excerpt</span>
              <div className="max-h-24 overflow-y-auto p-3 rounded-xl bg-[#F8FAFF] border border-[#E2E8F0] text-xs text-[#475569] whitespace-pre-wrap">
                {trimmedText.slice(0, 600)}
                {trimmedText.length > 600 ? "..." : ""}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Additional details (optional)</span>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share what was inaccurate, harmful, or unhelpful..."
                className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-xs focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE3F5] text-xs font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] px-5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Flag className="w-3.5 h-3.5" />
                    <span>Submit Report</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
