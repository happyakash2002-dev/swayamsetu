import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  ExternalLink,
  ShieldCheck,
  BookOpen,
  Video,
  Headphones,
  GraduationCap,
  FileText,
  Film,
  Gamepad2,
  Plus,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { LearningFormat, LearningResource } from "../types.ts";
import { VERIFIED_RESOURCES } from "../data/verifiedResources.ts";
import { safeExternalUrl } from "../utils/url.ts";
import { api } from "../utils/api.ts";

interface ResourceLibraryViewProps {
  userName: string;
  onToast: (msg: string) => void;
}

const OWNERSHIP_LABELS: Record<LearningResource["ownershipClass"], string> = {
  third_party_licensed: "Third-Party Licensed Resource",
  public_domain: "Public Domain Material",
  platform_created: "Platform-Created Content",
  ai_generated: "AI-Generated Content (Terms Apply)",
};

const CATEGORIES = ["All", "Marketing", "Psychology", "Finance", "Agriculture", "Leadership", "Tech", "Science", "Humanities"];

const FORMAT_FILTERS: { id: "all" | LearningFormat; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "all", label: "All", icon: ShieldCheck },
  { id: "books", label: "Books", icon: BookOpen },
  { id: "youtube", label: "Videos", icon: Video },
  { id: "courses", label: "Courses", icon: GraduationCap },
  { id: "podcasts", label: "Podcasts", icon: Headphones },
  { id: "papers", label: "Papers", icon: FileText },
  { id: "documentaries", label: "Docs", icon: Film },
  { id: "practical", label: "Practice", icon: Gamepad2 },
];

export function ResourceLibraryView({ userName, onToast }: ResourceLibraryViewProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [format, setFormat] = useState<"all" | LearningFormat>("all");
  const [selected, setSelected] = useState<LearningResource | null>(null);
  const [serverApproved, setServerApproved] = useState<LearningResource[]>([]);
  const [showSubmit, setShowSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    creator: "",
    platform: "",
    url: "",
    category: "Psychology",
    format: "courses",
    license: "CC BY 4.0",
    verificationEvidence: "",
    attribution: "",
  });

  useEffect(() => {
    api
      .approvedResources()
      .then((res) => {
        const mapped: LearningResource[] = (res.resources || []).map((r) => ({
          id: String(r.id || ""),
          title: String(r.title || ""),
          creator: String(r.creator || ""),
          platform: String(r.platform || ""),
          url: String(r.url || ""),
          category: String(r.category || "General"),
          format: (String(r.format || "courses") as LearningFormat),
          durationLabel: "Open access",
          description: String(r.verificationEvidence || "Approved open educational resource."),
          keyTakeaways: [
            `License: ${String(r.license || "Open License")}`,
            `Attribution: ${String(r.attribution || r.creator || "")}`,
          ],
          license: String(r.license || "Open Access"),
          verificationEvidence: String(r.verificationEvidence || ""),
          attribution: String(r.attribution || ""),
          ownershipClass:
            (r.ownershipClass as LearningResource["ownershipClass"]) || "third_party_licensed",
          commercialUseAllowed: Boolean(r.commercialUseAllowed),
          lastVerifiedDate: String(r.lastVerifiedDate || ""),
          status: "verified",
        }));
        setServerApproved(mapped);
      })
      .catch(() => {
        // Gracefully stay on local pre-verified catalog if offline
      });
  }, []);

  const allResources = useMemo(() => {
    const seen = new Set(VERIFIED_RESOURCES.map((r) => r.url.toLowerCase()));
    const extras = serverApproved.filter((r) => !seen.has(r.url.toLowerCase()));
    return [...VERIFIED_RESOURCES, ...extras];
  }, [serverApproved]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allResources.filter((r) => {
      if (category !== "All" && r.category.toLowerCase() !== category.toLowerCase()) return false;
      if (format !== "all" && r.format !== format) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.platform.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.license.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [allResources, category, format, query]);

  const handleOpenResource = (res: LearningResource) => {
    const valid = safeExternalUrl(res.url);
    if (valid) {
      window.open(valid, "_blank", "noopener,noreferrer");
    } else {
      onToast("Resource link could not be validated.");
    }
  };

  const handleSubmitCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!safeExternalUrl(form.url)) {
      setSubmitError("Please enter a valid https:// or http:// URL.");
      return;
    }
    setSubmitting(true);
    try {
      await api.submitResource({
        ...form,
        submittedBy: userName || "Learner",
      });
      setShowSubmit(false);
      setForm({
        title: "",
        creator: "",
        platform: "",
        url: "",
        category: "Psychology",
        format: "courses",
        license: "CC BY 4.0",
        verificationEvidence: "",
        attribution: "",
      });
      onToast("Submitted for strict licensing verification in the Admin Portal.");
    } catch (err) {
      setSubmitError((err as Error).message || "Could not submit resource.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Resource Library
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Free. Legal. Open for you. Every resource documents creator, license, attribution, and verification status.
          </p>
        </div>
        <button
          onClick={() => setShowSubmit(true)}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#3B4FE4] hover:bg-[#2B3BC4] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Suggest Free Resource</span>
        </button>
      </div>

      {/* Ownership & Copyright Separation Notice */}
      <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-start gap-3 text-xs sm:text-sm text-[#065F46]">
        <ShieldCheck className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
        <p>
          <strong>Zero-cost & copyright separation:</strong> SwayamSetu links strictly to legally free open platforms (SWAYAM, NPTEL, OpenStax, MIT OCW, Khan Academy, arXiv, Project Gutenberg, Wikimedia, FAO). Paid books, pirated copies, and unverified uploads are excluded. Third-party ownership stays with original creators.
        </p>
      </div>

      {/* Search & Format Controls */}
      <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search verified free courses, books, podcasts, or licenses..."
            className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#3B4FE4]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {FORMAT_FILTERS.map((f) => {
            const Icon = f.icon;
            const active = format === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#3B4FE4] text-white border-[#3B4FE4]"
                    : "bg-[#F8FAFF] text-[#334155] border-[#DCE3F5] hover:border-[#3B4FE4]/40"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#F1F5F9]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                category === cat
                  ? "bg-[#EEF2FF] text-[#1E2A78] font-semibold"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Resource Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] p-10 text-center space-y-2">
          <p className="font-semibold text-[#0F172A]">No matching verified resources found.</p>
          <p className="text-sm text-[#64748B]">Try clearing filters or suggest a verified open resource.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((res) => (
            <div
              key={res.id}
              className="bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-5 flex flex-col justify-between gap-4 hover:border-[#3B4FE4]/40 transition-colors"
            >
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#475569] flex items-center justify-between gap-2">
                  <span className="truncate">
                    {res.platform} · {res.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#059669] shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                </div>
                <h2 className="font-display text-base font-bold text-[#0F172A] leading-snug">
                  {res.title}
                </h2>
                <p className="text-xs text-[#475569] leading-relaxed line-clamp-3">
                  {res.description}
                </p>
                <div className="text-[11px] text-[#64748B] pt-1">
                  License: <span className="font-medium text-[#334155]">{res.license}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[#F1F5F9]">
                <button
                  onClick={() => setSelected(res)}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-[#1E2A78] text-xs font-semibold cursor-pointer"
                >
                  Licence Details
                </button>
                <button
                  onClick={() => handleOpenResource(res)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Licence Verification Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#059669]">
                  Verified Free Resource · {selected.platform}
                </div>
                <h3 className="font-display text-xl font-bold text-[#0F172A] mt-0.5">
                  {selected.title}
                </h3>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="w-9 h-9 rounded-xl bg-[#F8FAFF] flex items-center justify-center text-[#475569] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs sm:text-sm text-[#334155] bg-[#F8FAFF] p-4 rounded-2xl border border-[#DCE3F5]">
              <div><strong>Original Creator:</strong> {selected.creator}</div>
              <div><strong>Licence:</strong> {selected.license}</div>
              <div><strong>Verification Evidence:</strong> {selected.verificationEvidence}</div>
              <div><strong>Attribution Required:</strong> {selected.attribution}</div>
              <div><strong>Ownership Category:</strong> {OWNERSHIP_LABELS[selected.ownershipClass]}</div>
              <div><strong>Commercial Use Permitted:</strong> {selected.commercialUseAllowed ? "Yes" : "Personal/Non-Commercial"}</div>
              <div><strong>Last Verified:</strong> <span className="font-mono tabular-nums">{selected.lastVerifiedDate}</span></div>
            </div>

            {selected.keyTakeaways.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0F172A]">Key Takeaways</div>
                <ul className="space-y-1 text-xs sm:text-sm text-[#475569]">
                  {selected.keyTakeaways.map((kt) => (
                    <li key={kt} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{kt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE3F5] text-sm font-semibold text-[#475569] cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() => handleOpenResource(selected)}
                className="px-5 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Original Source</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suggest Free Resource Modal */}
      {showSubmit && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCandidate}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                Suggest a Free Open Resource
              </h3>
              <button
                type="button"
                onClick={() => setShowSubmit(false)}
                className="w-9 h-9 rounded-xl bg-[#F8FAFF] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#475569]">
              Submissions enter the Admin Verification Queue. Only legally free, openly licensed links are approved.
            </p>
            {submitError && (
              <div className="p-3 rounded-xl bg-red-50 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Resource title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
              <input
                required
                placeholder="Original creator"
                value={form.creator}
                onChange={(e) => setForm({ ...form, creator: e.target.value })}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
              <input
                required
                placeholder="Platform (e.g. NPTEL)"
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
              <input
                required
                placeholder="Licence (e.g. CC BY 4.0)"
                value={form.license}
                onChange={(e) => setForm({ ...form, license: e.target.value })}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
              />
            </div>
            <input
              required
              type="url"
              placeholder="Direct URL (https://...)"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
            <textarea
              rows={2}
              placeholder="Where is the license stated? (verification evidence)"
              value={form.verificationEvidence}
              onChange={(e) => setForm({ ...form, verificationEvidence: e.target.value })}
              className="w-full p-3 rounded-xl bg-[#F8FAFF] border border-[#DCE3F5] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmit(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE3F5] text-sm font-semibold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#3B4FE4] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Submitting..." : "Submit for Review"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
