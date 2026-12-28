import crypto from "crypto";
import fs from "fs";
import path from "path";

export type AdminRole =
  | "super_admin"
  | "content_admin"
  | "assessment_admin"
  | "support_admin";

export interface AdminResourceRecord {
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
  ownershipClass: "third_party_licensed" | "public_domain" | "platform_created" | "ai_generated";
  commercialUseAllowed: boolean;
  lastVerifiedDate: string;
  status: "verified" | "pending" | "rejected";
  submittedBy: string;
  notes?: string;
}

export interface AdminRubric {
  id: string;
  skill: string;
  description: string;
  criteria: { level: string; scoreRange: string; descriptor: string }[];
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: AdminRole | "system";
  action: string;
  target: string;
  detail: string;
}

export interface AdminFeedback {
  id: string;
  timestamp: string;
  userName: string;
  category: string;
  message: string;
  status: "open" | "reviewed" | "resolved";
}

export interface AdminConfig {
  defaultModel: "gemini-helium" | "gemini-3.5-flash-lite";
  goalSystemPrompt: string;
  coachSystemPrompt: string;
  ethicsGuardrailNote: string;
  allowUserResourceSubmissions: boolean;
  strictLicenseVerification: boolean;
  updatedAt: string;
}

export interface PersistedAdminStore {
  credentialHash: string | null;
  credentialSalt: string | null;
  claimedAt: string | null;
  config: AdminConfig;
  resourceQueue: AdminResourceRecord[];
  rubrics: AdminRubric[];
  feedback: AdminFeedback[];
  auditLogs: AdminAuditLog[];
  aiCallStats: {
    interpretGoals: number;
    generateProgramme: number;
    generateChallenge: number;
    generateScenario: number;
    evaluateResponse: number;
    coachChat: number;
    reschedule: number;
    reportInsights: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_PATH = path.resolve(DATA_DIR, "admin-store.json");

function createDefaultStore(): PersistedAdminStore {
  const now = new Date().toISOString();
  return {
    credentialHash: null,
    credentialSalt: null,
    claimedAt: null,
    config: {
      defaultModel: "gemini-helium",
      goalSystemPrompt:
        "Act as SwayamSetu's empathetic, rigorous personal development architect. Clarify ambiguous ambitions ethically, map overlapping skills, flag unrealistic timelines, and break ambitions into concrete measurable objectives across any academic, professional, creative, or life domain.",
      coachSystemPrompt:
        "Act as SwayamSetu's personal AI growth coach. Ground every reply in the learner's approved goals, schedule, completion history, and assessment feedback. Offer clear, actionable, encouraging steps without making clinical or psychological diagnoses.",
      ethicsGuardrailNote:
        "When users enter ambiguous terms like 'manipulative' or 'control people', ask clarifying questions to steer toward ethical persuasion, social intelligence, boundaries, and understanding human behavior.",
      allowUserResourceSubmissions: true,
      strictLicenseVerification: true,
      updatedAt: now,
    },
    resourceQueue: [
      {
        id: "res-queue-1",
        title: "Introduction to Consumer Psychology — Open Lecture Series",
        creator: "SWAYAM / IIM Faculty",
        platform: "SWAYAM",
        url: "https://swayam.gov.in/",
        category: "Psychology",
        format: "course",
        license: "Open Educational Access (Gov. of India)",
        verificationEvidence: "Official Ministry of Education free public course catalog.",
        attribution: "SWAYAM National Programme, Government of India",
        ownershipClass: "third_party_licensed",
        commercialUseAllowed: false,
        lastVerifiedDate: "2026-12-10",
        status: "verified",
        submittedBy: "Content Team",
      },
      {
        id: "res-queue-2",
        title: "OpenStax Principles of Marketing",
        creator: "OpenStax, Rice University",
        platform: "OpenStax",
        url: "https://openstax.org/details/books/principles-marketing",
        category: "Marketing",
        format: "book",
        license: "CC BY 4.0",
        verificationEvidence: "Explicit Creative Commons Attribution 4.0 license on OpenStax book page.",
        attribution: "OpenStax, Principles of Marketing (CC BY 4.0)",
        ownershipClass: "third_party_licensed",
        commercialUseAllowed: true,
        lastVerifiedDate: "2026-12-12",
        status: "verified",
        submittedBy: "Content Team",
      },
      {
        id: "res-queue-3",
        title: "NPTEL Sustainable Agriculture & Soil Health",
        creator: "IIT Kharagpur / NPTEL",
        platform: "NPTEL",
        url: "https://nptel.ac.in/",
        category: "Agriculture",
        format: "course",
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
        format: "course",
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
    ],
    rubrics: [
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
        updatedAt: now,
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
        updatedAt: now,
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
        updatedAt: now,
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
        updatedAt: now,
      },
    ],
    feedback: [
      {
        id: "fb-1",
        timestamp: now,
        userName: "Akash Joshi (Demo)",
        category: "Brain Arena",
        message: "Mystery Detective cases tied to marketing negotiation are super engaging.",
        status: "reviewed",
      },
      {
        id: "fb-2",
        timestamp: now,
        userName: "Learner Feedback",
        category: "Resource Library",
        message: "Would love more CC-licensed regional language podcasts for finance basics.",
        status: "open",
      },
    ],
    auditLogs: [
      {
        id: "log-init",
        timestamp: now,
        actor: "system",
        role: "system",
        action: "STORE_INITIALIZED",
        target: "admin-store",
        detail: "Default rubrics, strict licensing policy, and starter verification queue initialized.",
      },
    ],
    aiCallStats: {
      interpretGoals: 0,
      generateProgramme: 0,
      generateChallenge: 0,
      generateScenario: 0,
      evaluateResponse: 0,
      coachChat: 0,
      reschedule: 0,
      reportInsights: 0,
    },
  };
}

let cachedStore: PersistedAdminStore | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getAdminStore(): PersistedAdminStore {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as PersistedAdminStore;
      cachedStore = parsed;
      return parsed;
    }
  } catch (err) {
    console.warn("Could not read admin store, creating default:", err);
  }
  const initial = createDefaultStore();
  cachedStore = initial;
  saveAdminStore(initial);
  return initial;
}

export function saveAdminStore(store: PersistedAdminStore): void {
  ensureDir();
  cachedStore = store;
  const tmpPath = path.resolve(DATA_DIR, `admin-store.${process.pid}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf-8");
  fs.renameSync(tmpPath, STORE_PATH);
}

export function appendAuditLog(
  actor: string,
  role: AdminRole | "system",
  action: string,
  target: string,
  detail: string
): void {
  const store = getAdminStore();
  store.auditLogs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    actor,
    role,
    action,
    target,
    detail: detail.slice(0, 400),
  });
  if (store.auditLogs.length > 200) {
    store.auditLogs = store.auditLogs.slice(0, 200);
  }
  saveAdminStore(store);
}

export function incrementAiStat(key: keyof PersistedAdminStore["aiCallStats"]): void {
  const store = getAdminStore();
  store.aiCallStats[key] = (store.aiCallStats[key] || 0) + 1;
  saveAdminStore(store);
}

export function hasEnvPasscode(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

export function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex ? Buffer.from(saltHex, "hex") : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return { hash: derived.toString("hex"), salt: salt.toString("hex") };
}

export function verifyPassword(password: string, expectedHashHex: string, saltHex: string): boolean {
  const { hash } = hashPassword(password, saltHex);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHashHex, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyEnvPasscode(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE;
  if (!envPass) return false;
  const a = crypto.createHash("sha256").update(password).digest();
  const b = crypto.createHash("sha256").update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

interface AdminSession {
  token: string;
  role: AdminRole;
  actor: string;
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const activeSessions = new Map<string, AdminSession>();

export function createAdminSession(role: AdminRole, actor: string): AdminSession {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const session: AdminSession = {
    token,
    role,
    actor,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  activeSessions.set(token, session);
  return session;
}

export function getAdminSession(authHeader?: string): AdminSession | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

export function revokeAdminSession(authHeader?: string): void {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return;
  const token = authHeader.slice(7).trim();
  activeSessions.delete(token);
}

export function isValidSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
