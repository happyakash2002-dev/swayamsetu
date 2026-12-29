import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default(""),
  role: text("role").notNull().default("user"), // super_admin | content_admin | assessment_admin | support_admin | user
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const adminConfig = pgTable("admin_config", {
  id: integer("id").primaryKey(), // singleton row id = 1
  defaultModel: text("default_model").notNull().default("gemini-helium"),
  goalSystemPrompt: text("goal_system_prompt").notNull(),
  coachSystemPrompt: text("coach_system_prompt").notNull(),
  ethicsGuardrailNote: text("ethics_guardrail_note").notNull(),
  allowUserResourceSubmissions: boolean("allow_user_resource_submissions")
    .notNull()
    .default(true),
  strictLicenseVerification: boolean("strict_license_verification")
    .notNull()
    .default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const resourceQueue = pgTable("resource_queue", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  creator: text("creator").notNull(),
  platform: text("platform").notNull(),
  url: text("url").notNull(),
  category: text("category").notNull(),
  format: text("format").notNull(),
  license: text("license").notNull(),
  verificationEvidence: text("verification_evidence").notNull(),
  attribution: text("attribution").notNull(),
  ownershipClass: text("ownership_class").notNull().default("third_party_licensed"),
  commercialUseAllowed: boolean("commercial_use_allowed").notNull().default(false),
  lastVerifiedDate: text("last_verified_date").notNull(),
  status: text("status").notNull().default("pending"), // verified | pending | rejected
  submittedBy: text("submitted_by").notNull().default("Content Team"),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const rubrics = pgTable("rubrics", {
  id: text("id").primaryKey(),
  skill: text("skill").notNull(),
  description: text("description").notNull(),
  criteria: jsonb("criteria")
    .$type<Array<{ level: string; scoreRange: string; descriptor: string }>>()
    .notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const feedbackItems = pgTable("feedback_items", {
  id: text("id").primaryKey(),
  userName: text("user_name").notNull(),
  category: text("category").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"), // open | reviewed | resolved
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: text("id").primaryKey(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  actor: text("actor").notNull(),
  role: text("role").notNull(),
  action: text("action").notNull(),
  target: text("target").notNull(),
  detail: text("detail").notNull(),
});

export const aiCallStats = pgTable("ai_call_stats", {
  statKey: text("stat_key").primaryKey(),
  callCount: integer("call_count").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const aiReports = pgTable("ai_reports", {
  id: text("id").primaryKey(),
  feature: text("feature").notNull(),
  reason: text("reason").notNull(),
  reportedText: text("reported_text").notNull(),
  userComment: text("user_comment").notNull().default(""),
  userName: text("user_name").notNull().default("Learner"),
  status: text("status").notNull().default("open"), // open | reviewed | resolved
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
