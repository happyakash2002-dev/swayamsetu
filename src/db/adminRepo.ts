import crypto from "crypto";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "./index.ts";
import {
  adminConfig,
  aiCallStats,
  aiReports,
  auditLogs,
  feedbackItems,
  resourceQueue,
  rubrics,
  users,
} from "./schema.ts";

export type AdminRole =
  | "super_admin"
  | "content_admin"
  | "assessment_admin"
  | "support_admin";

const DEFAULT_OWNER_EMAIL = "happyakash2002@gmail.com";
const ENV_ADMIN_EMAIL = (process.env["ADMIN_EMAIL"] || "").trim().toLowerCase();
const INITIAL_ADMIN_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ENV_ADMIN_EMAIL)
  ? ENV_ADMIN_EMAIL
  : DEFAULT_OWNER_EMAIL;

const DEFAULT_CONFIG = {
  id: 1,
  defaultModel: "gemini-helium",
  goalSystemPrompt:
    "Act as SwayamSetu's empathetic, rigorous personal development architect. Clarify ambiguous ambitions ethically, map overlapping skills, flag unrealistic timelines, and break ambitions into concrete measurable objectives across any academic, professional, creative, or life domain.",
  coachSystemPrompt:
    "Act as SwayamSetu's personal AI growth coach. Ground every reply in the learner's approved goals, schedule, completion history, and assessment feedback. Offer clear, actionable, encouraging steps without making clinical or psychological diagnoses.",
  ethicsGuardrailNote:
    "When users enter ambiguous terms like 'manipulative' or 'control people', ask clarifying questions to steer toward ethical persuasion, social intelligence, boundaries, and understanding human behavior.",
  allowUserResourceSubmissions: true,
  strictLicenseVerification: true,
};

const SEED_RESOURCES = [
  {
    id: "res-queue-1",
    title: "Introduction to Consumer Psychology — Open Lecture Series",
    creator: "SWAYAM / IIM Faculty",
    platform: "SWAYAM",
    url: "https://swayam.gov.in/",
    category: "Psychology",
    format: "courses",
    license: "Open Educational Access (Gov. of India)",
    verificationEvidence: "Official Ministry of Education free public course catalog.",
    attribution: "SWAYAM National Programme, Government of India",
    ownershipClass: "third_party_licensed",
    commercialUseAllowed: false,
    lastVerifiedDate: "2026-12-10",
    status: "verified",
    submittedBy: "Content Team",
    notes: "",
  },
  {
    id: "res-queue-2",
    title: "OpenStax Principles of Marketing",
    creator: "OpenStax, Rice University",
    platform: "OpenStax",
    url: "https://openstax.org/details/books/principles-marketing",
    category: "Marketing",
    format: "books",
    license: "CC BY 4.0",
    verificationEvidence: "Explicit Creative Commons Attribution 4.0 license on OpenStax book page.",
    attribution: "OpenStax, Principles of Marketing (CC BY 4.0)",
    ownershipClass: "third_party_licensed",
    commercialUseAllowed: true,
    lastVerifiedDate: "2026-12-12",
    status: "verified",
    submittedBy: "Content Team",
    notes: "",
  },
  {
    id: "res-queue-3",
    title: "NPTEL Sustainable Agriculture & Soil Health",
    creator: "IIT Kharagpur / NPTEL",
    platform: "NPTEL",
    url: "https://nptel.ac.in/",
    category: "Agriculture",
    format: "courses",
    license: "CC BY-SA 4.0",
    verificationEvidence: "NPTEL open archive states CC BY-SA 4.0 license terms for open courseware.",
    attribution: "NPTEL / IIT Faculty (CC BY-SA 4.0)",
    ownershipClass: "third_party_licensed",
    commercialUseAllowed: true,
    lastVerifiedDate: "2026-12-08",
    status: "pending",
    submittedBy: "AI Discovery Candidate",
    notes: "Awaiting final reviewer confirmation of specific module permalink.",
  },
  {
    id: "res-queue-4",
    title: "MIT OpenCourseWare — Practical Negotiation & Leadership",
    creator: "MIT Sloan School of Management",
    platform: "MIT OpenCourseWare",
    url: "https://ocw.mit.edu/",
    category: "Leadership",
    format: "courses",
    license: "CC BY-NC-SA 4.0",
    verificationEvidence: "MIT OCW global licensing policy verified on site footer.",
    attribution: "MIT OpenCourseWare (CC BY-NC-SA 4.0)",
    ownershipClass: "third_party_licensed",
    commercialUseAllowed: false,
    lastVerifiedDate: "2026-12-15",
    status: "pending",
    submittedBy: "Community Submission",
    notes: "Confirm non-commercial attribution banner before promoting to Featured.",
  },
];

const SEED_RUBRICS = [
  {
    id: "rub-critical",
    skill: "Critical Thinking",
    description: "Evaluates evidence analysis, assumption checking, and structured reasoning.",
    criteria: [
      { level: "Foundational", scoreRange: "0-49", descriptor: "Relies on surface reaction without weighing alternatives or evidence." },
      { level: "Developing", scoreRange: "50-74", descriptor: "Identifies main trade-offs and cites at least one supporting reason." },
      { level: "Proficient", scoreRange: "75-89", descriptor: "Weighs opposing viewpoints, flags bias, and justifies conclusions clearly." },
      { level: "Exceptional", scoreRange: "90-100", descriptor: "Synthesizes nuance, second-order impacts, and testable next steps." },
    ],
  },
  {
    id: "rub-comm",
    skill: "Communication",
    description: "Measures clarity, tone, active listening, and persuasion ethics.",
    criteria: [
      { level: "Foundational", scoreRange: "0-49", descriptor: "Unclear or reactive framing that overlooks the audience's perspective." },
      { level: "Developing", scoreRange: "50-74", descriptor: "Addresses the core point politely with basic structure." },
      { level: "Proficient", scoreRange: "75-89", descriptor: "Empathetic, structured message that invites constructive dialogue." },
      { level: "Exceptional", scoreRange: "90-100", descriptor: "Frames shared interests precisely and closes with an actionable next step." },
    ],
  },
  {
    id: "rub-leadership",
    skill: "Leadership",
    description: "Evaluates accountability, conflict resolution, and empowering others.",
    criteria: [
      { level: "Foundational", scoreRange: "0-49", descriptor: "Avoids ownership or shifts blame when obstacles appear." },
      { level: "Developing", scoreRange: "50-74", descriptor: "Takes partial ownership and assigns basic corrective tasks." },
      { level: "Proficient", scoreRange: "75-89", descriptor: "Balances accountability with support, clarifying priorities calmly." },
      { level: "Exceptional", scoreRange: "90-100", descriptor: "Turns setbacks into resilient systems while elevating team trust." },
    ],
  },
  {
    id: "rub-ethics",
    skill: "Ethical Judgement",
    description: "Evaluates fairness, transparency, and respect for autonomy.",
    criteria: [
      { level: "Foundational", scoreRange: "0-49", descriptor: "Prioritizes short-term win over honesty or stakeholder trust." },
      { level: "Developing", scoreRange: "50-74", descriptor: "Follows stated rules with basic awareness of stakeholders." },
      { level: "Proficient", scoreRange: "75-89", descriptor: "Chooses transparent, fair options that uphold long-term trust." },
      { level: "Exceptional", scoreRange: "90-100", descriptor: "Anticipates unintended harms and designs ethical win-win solutions." },
    ],
  },
];

const AI_STAT_KEYS = [
  "interpretGoals",
  "generateProgramme",
  "generateChallenge",
  "generateScenario",
  "evaluateResponse",
  "coachChat",
  "reschedule",
  "reportInsights",
] as const;

export type AiStatKey = (typeof AI_STAT_KEYS)[number];

let seededInProcess = false;

export async function ensureSeeded(): Promise<void> {
  if (seededInProcess) return;
  try {
    await db
      .insert(adminConfig)
      .values(DEFAULT_CONFIG)
      .onConflictDoNothing({ target: adminConfig.id });

    for (const r of SEED_RESOURCES) {
      await db
        .insert(resourceQueue)
        .values(r)
        .onConflictDoNothing({ target: resourceQueue.id });
    }

    for (const rub of SEED_RUBRICS) {
      await db
        .insert(rubrics)
        .values(rub)
        .onConflictDoNothing({ target: rubrics.id });
    }

    for (const statKey of AI_STAT_KEYS) {
      await db
        .insert(aiCallStats)
        .values({ statKey, callCount: 0 })
        .onConflictDoNothing({ target: aiCallStats.statKey });
    }

    const existingFb = await db.select({ id: feedbackItems.id }).from(feedbackItems).limit(1);
    if (existingFb.length === 0) {
      await db
        .insert(feedbackItems)
        .values([
          {
            id: "fb-1",
            userName: "Akash Joshi (Demo)",
            category: "Brain Arena",
            message: "Mystery Detective cases tied to marketing negotiation are super engaging.",
            status: "reviewed",
          },
          {
            id: "fb-2",
            userName: "Learner Feedback",
            category: "Resource Library",
            message: "Would love more CC-licensed regional language podcasts for finance basics.",
            status: "open",
          },
        ])
        .onConflictDoNothing({ target: feedbackItems.id });
    }

    const existingLogs = await db.select({ id: auditLogs.id }).from(auditLogs).limit(1);
    if (existingLogs.length === 0) {
      await db
        .insert(auditLogs)
        .values({
          id: "log-init",
          actor: "system",
          role: "system",
          action: "DB_INITIALIZED",
          target: "cloudsql-postgres",
          detail: "Persistent PostgreSQL tables seeded with strict licensing rules and rubrics.",
        })
        .onConflictDoNothing({ target: auditLogs.id });
    }

    seededInProcess = true;
  } catch (error) {
    console.error("Failed to seed PostgreSQL admin tables:", error);
    throw new Error("Database initialization failed. Please try again later.", { cause: error });
  }
}

export function isValidSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isAdminRole(role: string): role is AdminRole {
  return (
    role === "super_admin" ||
    role === "content_admin" ||
    role === "assessment_admin" ||
    role === "support_admin"
  );
}

export async function syncFirebaseUser(
  uid: string,
  email: string,
  displayName: string,
  emailVerified = false,
  signInProvider = ""
) {
  try {
    const normalizedEmail = (email || "").trim().toLowerCase();
    const isVerifiedGoogle =
      emailVerified === true && signInProvider === "google.com";
    const isOwnerAdmin =
      isVerifiedGoogle && normalizedEmail === INITIAL_ADMIN_EMAIL;

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const nextRole =
        isOwnerAdmin && existing[0].role !== "super_admin"
          ? "super_admin"
          : existing[0].role;
      const [updated] = await db
        .update(users)
        .set({
          email: normalizedEmail || existing[0].email,
          displayName: displayName || existing[0].displayName,
          role: nextRole,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName || normalizedEmail.split("@")[0] || "User",
        role: isOwnerAdmin ? "super_admin" : "user",
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName || normalizedEmail.split("@")[0] || "User",
          updatedAt: new Date(),
        },
      })
      .returning();

    return created;
  } catch (error) {
    console.error("Database user sync failed:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function deleteUserByUid(uid: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(users)
      .where(eq(users.uid, uid))
      .returning({ id: users.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Database user deletion failed:", error);
    throw new Error("Could not delete account record. Please try again later.", {
      cause: error,
    });
  }
}

export async function getAdminConfig() {
  try {
    await ensureSeeded();
    const [row] = await db
      .select()
      .from(adminConfig)
      .where(eq(adminConfig.id, 1))
      .limit(1);
    return row || { ...DEFAULT_CONFIG, updatedAt: new Date() };
  } catch (error) {
    console.error("Failed to fetch admin config:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateAdminConfig(patch: {
  defaultModel: "gemini-helium" | "gemini-3.5-flash-lite";
  goalSystemPrompt: string;
  coachSystemPrompt: string;
  ethicsGuardrailNote: string;
  allowUserResourceSubmissions: boolean;
  strictLicenseVerification: boolean;
}) {
  try {
    await ensureSeeded();
    const [updated] = await db
      .update(adminConfig)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(adminConfig.id, 1))
      .returning();
    return updated;
  } catch (error) {
    console.error("Failed to update admin config:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function listResources(onlyVerified = false) {
  try {
    await ensureSeeded();
    if (onlyVerified) {
      return await db
        .select()
        .from(resourceQueue)
        .where(eq(resourceQueue.status, "verified"))
        .orderBy(desc(resourceQueue.createdAt));
    }
    return await db
      .select()
      .from(resourceQueue)
      .orderBy(desc(resourceQueue.createdAt));
  } catch (error) {
    console.error("Failed to list resources:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function insertSubmittedResource(record: {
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
  submittedBy: string;
}) {
  try {
    await ensureSeeded();
    const [created] = await db
      .insert(resourceQueue)
      .values({
        ...record,
        ownershipClass: "third_party_licensed",
        commercialUseAllowed: false,
        lastVerifiedDate: new Date().toISOString().slice(0, 10),
        status: "pending",
        notes: "Awaiting administrator licence verification.",
      })
      .returning();
    return created;
  } catch (error) {
    console.error("Failed to insert resource submission:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateResourceStatus(
  id: string,
  patch: {
    status?: "verified" | "pending" | "rejected";
    license?: string;
    verificationEvidence?: string;
    notes?: string;
  }
) {
  try {
    await ensureSeeded();
    const [existing] = await db
      .select()
      .from(resourceQueue)
      .where(eq(resourceQueue.id, id))
      .limit(1);
    if (!existing) return null;

    const [updated] = await db
      .update(resourceQueue)
      .set({
        status: patch.status ?? existing.status,
        license: patch.license ?? existing.license,
        verificationEvidence: patch.verificationEvidence ?? existing.verificationEvidence,
        notes: patch.notes ?? existing.notes,
        lastVerifiedDate: new Date().toISOString().slice(0, 10),
      })
      .where(eq(resourceQueue.id, id))
      .returning();
    return updated;
  } catch (error) {
    console.error("Failed to update resource status:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function listRubrics() {
  try {
    await ensureSeeded();
    return await db.select().from(rubrics).orderBy(rubrics.skill);
  } catch (error) {
    console.error("Failed to list rubrics:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateRubricDescription(id: string, description: string) {
  try {
    await ensureSeeded();
    const [updated] = await db
      .update(rubrics)
      .set({ description, updatedAt: new Date() })
      .where(eq(rubrics.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error("Failed to update rubric:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function listFeedback() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(feedbackItems)
      .orderBy(desc(feedbackItems.createdAt))
      .limit(100);
  } catch (error) {
    console.error("Failed to list feedback:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function insertFeedback(userName: string, category: string, message: string) {
  try {
    await ensureSeeded();
    const [created] = await db
      .insert(feedbackItems)
      .values({
        id: `fb-${crypto.randomUUID().slice(0, 8)}`,
        userName,
        category,
        message,
        status: "open",
      })
      .returning();
    return created;
  } catch (error) {
    console.error("Failed to insert feedback:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateFeedbackStatus(id: string, status: "open" | "reviewed" | "resolved") {
  try {
    await ensureSeeded();
    const [updated] = await db
      .update(feedbackItems)
      .set({ status })
      .where(eq(feedbackItems.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error("Failed to update feedback:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function listAuditLogs() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.timestamp))
      .limit(80);
  } catch (error) {
    console.error("Failed to list audit logs:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function appendAuditLog(
  actor: string,
  role: string,
  action: string,
  target: string,
  detail: string
) {
  try {
    await ensureSeeded();
    await db.insert(auditLogs).values({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      actor: actor.slice(0, 100),
      role: role.slice(0, 40),
      action: action.slice(0, 60),
      target: target.slice(0, 80),
      detail: detail.slice(0, 400),
    });
  } catch (error) {
    console.error("Failed to append audit log:", error);
  }
}

export async function incrementAiStat(statKey: AiStatKey) {
  try {
    await ensureSeeded();
    await db
      .insert(aiCallStats)
      .values({ statKey, callCount: 1, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: aiCallStats.statKey,
        set: {
          callCount: sql`${aiCallStats.callCount} + 1`,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error("Failed to increment AI stat:", error);
  }
}

export async function getAiStatsMap(): Promise<Record<string, number>> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(aiCallStats);
    const out: Record<string, number> = {};
    for (const k of AI_STAT_KEYS) out[k] = 0;
    for (const r of rows) out[r.statKey] = r.callCount;
    return out;
  } catch (error) {
    console.error("Failed to fetch AI stats:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function listUsersForAdmin() {
  try {
    await ensureSeeded();
    return await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(100);
  } catch (error) {
    console.error("Failed to list users:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateUserRole(userId: number, role: AdminRole | "user") {
  try {
    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
      });
    return updated || null;
  } catch (error) {
    console.error("Failed to update user role:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function insertAiReport(payload: {
  feature: string;
  reason: string;
  reportedText: string;
  userComment: string;
  userName: string;
}) {
  try {
    await ensureSeeded();
    const [created] = await db
      .insert(aiReports)
      .values({
        id: `air-${crypto.randomUUID().slice(0, 8)}`,
        feature: payload.feature,
        reason: payload.reason,
        reportedText: payload.reportedText,
        userComment: payload.userComment,
        userName: payload.userName,
        status: "open",
      })
      .returning();
    return created;
  } catch (error) {
    console.error("Failed to insert AI report:", error);
    throw new Error("Could not submit report right now. Please try again later.", {
      cause: error,
    });
  }
}

export async function listAiReports() {
  try {
    await ensureSeeded();
    return await db
      .select()
      .from(aiReports)
      .orderBy(desc(aiReports.createdAt))
      .limit(100);
  } catch (error) {
    console.error("Failed to list AI reports:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export async function updateAiReportStatus(
  id: string,
  status: "open" | "reviewed" | "resolved"
) {
  try {
    await ensureSeeded();
    const [updated] = await db
      .update(aiReports)
      .set({ status })
      .where(eq(aiReports.id, id))
      .returning();
    return updated || null;
  } catch (error) {
    console.error("Failed to update AI report status:", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}

export function getInitialAdminEmail(): string {
  return INITIAL_ADMIN_EMAIL;
}
