import React from "react";
import { ArrowLeft, ShieldCheck, Database, HardDrive, Sparkles, Lock, Scale, Cookie } from "lucide-react";

interface PrivacyPolicyViewProps {
  onBack: () => void;
  onOpenDeleteAccount?: () => void;
  standalone?: boolean;
}

const SECTIONS = [
  {
    icon: HardDrive,
    title: "1. Data Stored Locally in Your Browser",
    body: [
      "Your personal learning profile, three open-ended ambitions, generated roadmap, themed calendar, notes, challenge attempts, assessment reflections, badges, and accessibility preferences are stored locally in your browser via localStorage.",
      "Demo Mode (Akash Joshi) is stored under a completely separate local key so exploring the demo never overwrites your personal learning journey.",
      "You retain full control: you can export a JSON backup, import an earlier backup, or permanently delete all personal browser data at any time from Profile & Settings.",
    ],
  },
  {
    icon: Database,
    title: "2. Server-Side Database Storage",
    body: [
      "SwayamSetu uses a persistent PostgreSQL database solely for platform-wide governance records: the curated zero-cost open resource licensing queue, evaluation rubrics, learner feedback submissions, anonymized aggregate AI feature counts, administrator configuration, and administrative audit logs.",
      "When you submit a free resource recommendation or feedback note, only the fields you type in that form are saved to the database for administrator review.",
      "When an administrator signs in via Google to access the Admin Portal, their verified Google account email, display name, and assigned role are stored in PostgreSQL to enforce role-based access control.",
    ],
  },
  {
    icon: Sparkles,
    title: "3. Server-Side AI Processing",
    body: [
      "AI features—including goal interpretation, roadmap generation, Brain Arena challenges, real-life scenario evaluation, adaptive rescheduling, report insights, and AI Coach conversations—are processed securely through our server API.",
      "Secret API keys are never sent to or stored inside your browser. Requests are processed with server-side non-persistent interaction settings (store: false) and only the relevant prompt text needed for your request is transmitted.",
    ],
  },
  {
    icon: Lock,
    title: "4. Authentication & Administrator Security",
    body: [
      "Standard learners do not need to create an account or submit credentials to use SwayamSetu.",
      "Access to the Administrator Governance Portal is strictly protected by verified Google Sign-In ID tokens validated server-side against role records stored in PostgreSQL. Open first-run password claims and shared browser passwords are not used.",
    ],
  },
  {
    icon: Scale,
    title: "5. Open-License Resources & Ownership Clarity",
    body: [
      "Every recommended learning link records its creator, platform, license, attribution, verification evidence, and ownership category (Third-Party Licensed, Public Domain, Platform-Created, or AI-Generated).",
      "External links open directly at the original publisher with standard rel=\"noopener noreferrer\" privacy protections so you always learn from legitimate, free, open-access sources.",
    ],
  },
  {
    icon: ShieldCheck,
    title: "6. Non-Clinical Assessment Disclaimer",
    body: [
      "Brain Arena scores, practical scenario feedback, and monthly progress reports reflect observed practice performance within SwayamSetu. They are educational coaching indicators only and never constitute psychological, medical, academic, or employment diagnoses.",
    ],
  },
  {
    icon: Cookie,
    title: "7. Local Storage, Caching & Installable App (PWA)",
    body: [
      "SwayamSetu does not use third-party advertising trackers or cross-site tracking cookies.",
      "When installed as a Progressive Web App, a service worker caches static application files and web fonts on your device so your interface and locally stored learning plans load reliably even with weak or offline connectivity. API requests are excluded from static navigation caching.",
    ],
  },
];

export function PrivacyPolicyView({
  onBack,
  onOpenDeleteAccount,
  standalone = false,
}: PrivacyPolicyViewProps) {
  const content = (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4FE4] hover:text-[#2B3BC4] cursor-pointer mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to SwayamSetu</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-[#475569]">
            Effective December 2026 · Plain-language overview of how SwayamSetu handles your learning data.
          </p>
        </div>
      </div>

      <div className="rounded-3xl bg-gradient-to-r from-[#0F1B4C] to-[#1E2A78] text-white p-6 space-y-2 shadow-sm">
        <div className="text-xs font-semibold text-[#FDE68A]">Core Privacy Principle</div>
        <p className="text-sm sm:text-base leading-relaxed text-blue-50">
          Your personal learning journey belongs to you. SwayamSetu keeps personal learner records inside your own browser, never sells data, avoids advertising trackers, and protects administrative controls with verified Google Sign-In.
        </p>
      </div>

      <div className="space-y-4">
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.title}
              className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-6 space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#3B4FE4] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  {sec.title}
                </h2>
              </div>
              <div className="space-y-2 text-xs sm:text-sm text-[#475569] leading-relaxed pl-0 sm:pl-12">
                {sec.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="bg-white rounded-3xl border border-[#DCE3F5] p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[#0F172A]">
          8. Questions, Requests &amp; Updates
        </h2>
        <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
          If you have privacy questions, licensing corrections, or feedback about this policy, submit a note through the <strong>Share Feedback</strong> form in Profile &amp; Settings. Material changes to how SwayamSetu stores or processes data will be reflected on this page with an updated effective date.
        </p>
        {onOpenDeleteAccount && (
          <button
            onClick={onOpenDeleteAccount}
            className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
          >
            Delete your account &amp; data →
          </button>
        )}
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
