import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import {
  AdminRole,
  appendAuditLog,
  deleteUserByUid,
  getAdminConfig,
  getAiStatsMap,
  getInitialAdminEmail,
  incrementAiStat,
  insertAiReport,
  insertFeedback,
  insertSubmittedResource,
  isAdminRole,
  isValidSafeHttpUrl,
  listAiReports,
  listAuditLogs,
  listFeedback,
  listResources,
  listRubrics,
  listUsersForAdmin,
  syncFirebaseUser,
  updateAdminConfig,
  updateAiReportStatus,
  updateFeedbackStatus,
  updateResourceStatus,
  updateRubricDescription,
  updateUserRole,
} from "./src/db/adminRepo.ts";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import { AuthRequest, requireFirebaseAuth } from "./src/middleware/auth.ts";
import { runCoachChat, runStructuredInteraction } from "./server/ai.ts";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set("trust proxy", 1);
app.use(express.json({ limit: "512kb" }));

// Lightweight in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number, bucketPrefix: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${bucketPrefix}:${req.ip || "local"}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (bucket.count >= maxPerMin) {
      return res.status(429).json({
        error: "Too many requests. Please wait a moment and try again.",
      });
    }
    bucket.count += 1;
    next();
  };
}

function cleanString(value: unknown, maxLen = 1000): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function handleApiError(res: Response, err: unknown, fallbackMessage: string) {
  const errorObj = err as { status?: number; message?: string };
  const status =
    typeof errorObj?.status === "number" && errorObj.status >= 400 && errorObj.status < 600
      ? errorObj.status
      : 500;
  const msg = errorObj?.message || fallbackMessage;
  if (msg.includes("GEMINI_API_KEY") || status === 503) {
    return res.status(503).json({ error: msg });
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return res.status(429).json({
      error: "AI quota limit reached. Please wait briefly or check Settings > Secrets.",
    });
  }
  if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED") || status === 403) {
    return res.status(403).json({
      error: "Please verify the Gemini API key in Settings > Secrets.",
    });
  }
  console.error(`[API Error] ${fallbackMessage}:`, msg);
  return res.status(status).json({ error: fallbackMessage });
}

interface AdminAuthedRequest extends AuthRequest {
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    displayName: string;
    role: string;
  };
}

function requireAdminRole(allowedRoles?: AdminRole[]) {
  return async (req: AdminAuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const fbUser = req.user;
      if (!fbUser || !fbUser.uid) {
        res.status(401).json({ error: "Google sign-in required." });
        return;
      }
      const signInProvider = fbUser.firebase?.sign_in_provider || "";
      if (fbUser.email_verified !== true || signInProvider !== "google.com") {
        res.status(403).json({
          error: "A verified Google account is required for administrator access.",
        });
        return;
      }
      const dbUser = await syncFirebaseUser(
        fbUser.uid,
        fbUser.email || "",
        fbUser.name || "",
        fbUser.email_verified === true,
        signInProvider
      );
      if (!isAdminRole(dbUser.role)) {
        res.status(403).json({
          error: "This Google account does not have administrator access.",
        });
        return;
      }
      if (allowedRoles && dbUser.role !== "super_admin" && !allowedRoles.includes(dbUser.role)) {
        res.status(403).json({
          error: `Your role (${dbUser.role}) does not have permission for this action.`,
        });
        return;
      }
      req.dbUser = dbUser;
      next();
    } catch (err) {
      handleApiError(res, err, "Could not verify administrator permissions.");
    }
  };
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== "" &&
        process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
    ),
    databaseBacked: true,
    authMode: "firebase-google",
  });
});

// Public approved open resource feed (from PostgreSQL)
app.get("/api/resources/approved", async (_req, res) => {
  try {
    const rows = await listResources(true);
    const approved = rows.filter((r) => isValidSafeHttpUrl(r.url));
    res.json({ resources: approved });
  } catch (err) {
    handleApiError(res, err, "Could not load verified resources.");
  }
});

// Public learner submission -> enters PostgreSQL pending verification queue
app.post("/api/resources/submit", rateLimit(15, "res-submit"), async (req, res) => {
  try {
    const cfg = await getAdminConfig();
    if (!cfg.allowUserResourceSubmissions) {
      return res.status(403).json({ error: "Resource submissions are currently paused by an administrator." });
    }
    const title = cleanString(req.body?.title, 180);
    const creator = cleanString(req.body?.creator, 140);
    const platform = cleanString(req.body?.platform, 100);
    const url = cleanString(req.body?.url, 500);
    const category = cleanString(req.body?.category, 80);
    const format = cleanString(req.body?.format, 40) || "courses";
    const license = cleanString(req.body?.license, 120);
    const verificationEvidence = cleanString(req.body?.verificationEvidence, 400);
    const attribution = cleanString(req.body?.attribution, 250);
    const submittedBy = cleanString(req.body?.submittedBy, 100) || "Learner";

    if (!title || !creator || !platform || !url || !license) {
      return res.status(400).json({ error: "Title, creator, platform, URL, and licence are required." });
    }
    if (!isValidSafeHttpUrl(url)) {
      return res.status(400).json({ error: "Please provide a valid http:// or https:// resource URL." });
    }

    const record = await insertSubmittedResource({
      id: `res-sub-${crypto.randomUUID().slice(0, 8)}`,
      title,
      creator,
      platform,
      url,
      category: category || "General",
      format,
      license,
      verificationEvidence: verificationEvidence || "Submitted by learner for licensing review.",
      attribution: attribution || `${creator} via ${platform}`,
      submittedBy,
    });
    await appendAuditLog(submittedBy, "learner", "RESOURCE_SUBMITTED", record.id, `Submitted "${title}" (${license}).`);
    res.status(201).json({ resource: record });
  } catch (err) {
    handleApiError(res, err, "Could not submit resource for review.");
  }
});

// Public learner feedback -> stored in PostgreSQL
app.post("/api/feedback", rateLimit(15, "feedback"), async (req, res) => {
  try {
    const userName = cleanString(req.body?.userName, 100) || "Learner";
    const category = cleanString(req.body?.category, 80) || "General";
    const message = cleanString(req.body?.message, 1200);
    if (!message) {
      return res.status(400).json({ error: "Feedback message cannot be empty." });
    }
    const entry = await insertFeedback(userName, category, message);
    res.status(201).json({ feedback: entry });
  } catch (err) {
    handleApiError(res, err, "Could not submit feedback.");
  }
});

// Public AI response report -> stored in PostgreSQL for admin review
const ALLOWED_REPORT_REASONS = new Set([
  "Inaccurate or misleading",
  "Harmful or unsafe",
  "Biased or unfair",
  "Off-topic or unhelpful",
  "Copyright or attribution concern",
  "Privacy concern",
  "Other",
]);

app.post("/api/ai/reports", rateLimit(20, "ai-report-submit"), async (req, res) => {
  try {
    const feature = cleanString(req.body?.feature, 80) || "AI Response";
    const rawReason = cleanString(req.body?.reason, 80);
    const reason = ALLOWED_REPORT_REASONS.has(rawReason) ? rawReason : "Other";
    const reportedText = cleanString(req.body?.reportedText, 4000);
    const userComment = cleanString(req.body?.userComment, 800);
    const userName = cleanString(req.body?.userName, 100) || "Learner";

    if (!reportedText) {
      return res.status(400).json({ error: "Reported response text is required." });
    }

    const entry = await insertAiReport({
      feature,
      reason,
      reportedText,
      userComment,
      userName,
    });
    res.status(201).json({ report: entry });
  } catch (err) {
    handleApiError(res, err, "Could not submit your report right now.");
  }
});

// Public read-only rubrics
app.get("/api/rubrics", async (_req, res) => {
  try {
    const rows = await listRubrics();
    res.json({ rubrics: rows });
  } catch (err) {
    handleApiError(res, err, "Could not load evaluation rubrics.");
  }
});

// ============================================================
// AI ENDPOINTS (Server-Side Gemini Interactions API)
// ============================================================

app.post("/api/ai/interpret-goals", rateLimit(20, "ai-interpret"), async (req, res) => {
  try {
    const learnInput = cleanString(req.body?.learnInput, 600);
    const skillsInput = cleanString(req.body?.skillsInput, 600);
    const becomeInput = cleanString(req.body?.becomeInput, 600);
    const profileSummary = cleanString(req.body?.profileSummary, 800);

    if (!learnInput && !skillsInput && !becomeInput) {
      return res.status(400).json({ error: "Please enter at least one ambition before interpreting." });
    }

    const cfg = await getAdminConfig();
    const result = await runStructuredInteraction({
      contextLabel: "interpreting your goals",
      systemInstruction: `${cfg.goalSystemPrompt}\n${cfg.ethicsGuardrailNote}\nReturn valid JSON matching the exact schema.`,
      prompt: `Analyze these three open-ended learner entries:\n1. What they want to learn/develop: "${learnInput || "(empty)"}"\n2. What skills/abilities they want to improve: "${skillsInput || "(empty)"}"\n3. What they want to become/accomplish: "${becomeInput || "(empty)"}"\n\nLearner profile: ${profileSummary || "Not specified"}\n\nIdentify underlying subjects, convert ambitions into 3 to 5 clear measurable objectives, detect overlapping skills, flag unrealistic timelines or scope conflicts, and ask clarifying questions for any ambiguous or ethically sensitive phrasing.`,
      schema: {
        type: "object",
        properties: {
          summary: { type: "string" },
          objectives: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                title: { type: "string" },
                category: { type: "string" },
                description: { type: "string" },
                measurableOutcome: { type: "string" },
                suggestedLevel: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
                sourceBox: { type: "string", enum: ["learn", "skills", "become", "combined"] },
                underlyingSkills: { type: "array", items: { type: "string" } },
              },
              required: [
                "id",
                "title",
                "category",
                "description",
                "measurableOutcome",
                "suggestedLevel",
                "sourceBox",
                "underlyingSkills",
              ],
            },
          },
          overlappingSkills: { type: "array", items: { type: "string" } },
          timelineNotes: { type: "array", items: { type: "string" } },
          clarificationQuestions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                term: { type: "string" },
                question: { type: "string" },
                options: { type: "array", items: { type: "string" } },
              },
              required: ["id", "term", "question", "options"],
            },
          },
        },
        required: [
          "summary",
          "objectives",
          "overlappingSkills",
          "timelineNotes",
          "clarificationQuestions",
        ],
      },
    });

    await incrementAiStat("interpretGoals");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not interpret your goals right now.");
  }
});

app.post("/api/ai/generate-programme", rateLimit(12, "ai-plan"), async (req, res) => {
  try {
    const profileSummary = cleanString(req.body?.profileSummary, 900);
    const durationLabel = cleanString(req.body?.durationLabel, 80) || "1 month";
    const dailyMinutes = Math.max(15, Math.min(240, Number(req.body?.dailyMinutes) || 45));
    const startDate = cleanString(req.body?.startDate, 20) || new Date().toISOString().slice(0, 10);
    const objectives = Array.isArray(req.body?.objectives) ? req.body.objectives.slice(0, 6) : [];
    const formatsSummary = cleanString(req.body?.formatsSummary, 600);
    const clarificationAnswers = cleanString(req.body?.clarificationAnswers, 600);

    if (objectives.length === 0) {
      return res.status(400).json({ error: "Please provide at least one approved learning objective." });
    }

    const cfg = await getAdminConfig();
    const result = await runStructuredInteraction({
      contextLabel: "generating your personalized roadmap",
      systemInstruction: `${cfg.goalSystemPrompt}\n${cfg.ethicsGuardrailNote}\nAll suggested activities must rely solely on legally free, open-access, public-domain, or Creative Commons learning material.`,
      prompt: `Generate a structured learning programme starting on ${startDate} for duration "${durationLabel}" (${dailyMinutes} min/day).\nLearner profile: ${profileSummary}\nPreferred formats: ${formatsSummary || "All open formats"}\nClarifications: ${clarificationAnswers || "None"}\nApproved objectives: ${JSON.stringify(objectives)}\n\nCreate a programme title, overview, up to 3 dynamic monthly themes (motif in: marketing, psychology, finance, agriculture, tech, leadership, science, humanities), 4 weekly milestones, and 14 daily activities starting from ${startDate}.`,
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          overview: { type: "string" },
          monthlyThemes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                monthKey: { type: "string" },
                monthLabel: { type: "string" },
                themeTitle: { type: "string" },
                focusSummary: { type: "string" },
                motif: {
                  type: "string",
                  enum: ["marketing", "psychology", "finance", "agriculture", "tech", "leadership", "science", "humanities"],
                },
              },
              required: ["monthKey", "monthLabel", "themeTitle", "focusSummary", "motif"],
            },
          },
          weeklyMilestones: {
            type: "array",
            items: {
              type: "object",
              properties: {
                week: { type: "integer" },
                title: { type: "string" },
                goalOutcome: { type: "string" },
              },
              required: ["week", "title", "goalOutcome"],
            },
          },
          activities: {
            type: "array",
            items: {
              type: "object",
              properties: {
                dateOffset: { type: "integer" },
                goalCategory: { type: "string" },
                topic: { type: "string" },
                objective: { type: "string" },
                durationMinutes: { type: "integer" },
                format: { type: "string" },
                resourceTitle: { type: "string" },
                resourcePlatform: { type: "string" },
                keyConcepts: { type: "array", items: { type: "string" } },
                practicalExercise: { type: "string" },
                isChallengeDay: { type: "boolean" },
              },
              required: [
                "dateOffset",
                "goalCategory",
                "topic",
                "objective",
                "durationMinutes",
                "format",
                "resourceTitle",
                "resourcePlatform",
                "keyConcepts",
                "practicalExercise",
                "isChallengeDay",
              ],
            },
          },
        },
        required: ["title", "overview", "monthlyThemes", "weeklyMilestones", "activities"],
      },
    });

    await incrementAiStat("generateProgramme");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not generate your learning programme right now.");
  }
});

app.post("/api/ai/generate-challenge", rateLimit(25, "ai-challenge"), async (req, res) => {
  try {
    const category = cleanString(req.body?.category, 80) || "Mystery Detective";
    const difficulty = cleanString(req.body?.difficulty, 40) || "intermediate";
    const goalsSummary = cleanString(req.body?.goalsSummary, 700);
    const mode = cleanString(req.body?.mode, 40) || "choice";

    const result = await runStructuredInteraction({
      contextLabel: "creating your Brain Arena challenge",
      systemInstruction:
        "You design joyful, thought-provoking Brain Arena challenges for SwayamSetu. Make challenges feel like detective cases, negotiations, strategy simulations, riddles, or debates—never dry school exams.",
      prompt: `Create a "${category}" challenge at "${difficulty}" difficulty in mode "${mode}" aligned with goals: ${goalsSummary || "critical thinking, communication"}.`,
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          category: { type: "string" },
          difficulty: { type: "string", enum: ["beginner", "intermediate", "advanced"] },
          mode: { type: "string", enum: ["choice", "written"] },
          xpReward: { type: "integer" },
          timeLimitSeconds: { type: "integer" },
          storySetup: { type: "string" },
          prompt: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correctIndex: { type: "integer" },
          idealKeyPoints: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
          skillTag: { type: "string" },
        },
        required: [
          "title",
          "category",
          "difficulty",
          "mode",
          "xpReward",
          "timeLimitSeconds",
          "storySetup",
          "prompt",
          "options",
          "correctIndex",
          "idealKeyPoints",
          "explanation",
          "skillTag",
        ],
      },
    });

    await incrementAiStat("generateChallenge");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not generate a new challenge right now.");
  }
});

app.post("/api/ai/generate-scenario", rateLimit(20, "ai-scenario"), async (req, res) => {
  try {
    const type = cleanString(req.body?.type, 40) || "daily";
    const goalsSummary = cleanString(req.body?.goalsSummary, 700);
    const recentTopics = cleanString(req.body?.recentTopics, 600);
    const weakSkills = cleanString(req.body?.weakSkills, 300);

    const rubricList = await listRubrics();
    const rubricSkills = rubricList.map((r) => r.skill).join(", ");

    const result = await runStructuredInteraction({
      contextLabel: "building your real-life assessment scenario",
      systemInstruction:
        "You design realistic, ethical practical scenario assessments for SwayamSetu. Never make clinical or psychological diagnoses.",
      prompt: `Generate a ${type} practical assessment scenario.\nLearner goals: ${goalsSummary}\nRecent topics: ${recentTopics}\nSkills to reinforce: ${weakSkills}\nRubric skills: ${rubricSkills}\nCreate 3 connected steps mixing choice and written reflection.`,
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          type: { type: "string", enum: ["daily", "weekly", "monthly"] },
          domain: { type: "string" },
          contextStory: { type: "string" },
          evaluatedSkills: { type: "array", items: { type: "string" } },
          steps: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                mode: { type: "string", enum: ["choice", "written"] },
                prompt: { type: "string" },
                options: { type: "array", items: { type: "string" } },
                bestOptionIndex: { type: "integer" },
                rubricHint: { type: "string" },
              },
              required: ["id", "mode", "prompt", "options", "bestOptionIndex", "rubricHint"],
            },
          },
        },
        required: ["title", "type", "domain", "contextStory", "evaluatedSkills", "steps"],
      },
    });

    await incrementAiStat("generateScenario");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not create your practical assessment right now.");
  }
});

app.post("/api/ai/evaluate-response", rateLimit(25, "ai-eval"), async (req, res) => {
  try {
    const scenarioTitle = cleanString(req.body?.scenarioTitle, 200);
    const contextStory = cleanString(req.body?.contextStory, 1200);
    const answersSummary = cleanString(req.body?.answersSummary, 2500);
    const evaluatedSkills = Array.isArray(req.body?.evaluatedSkills)
      ? req.body.evaluatedSkills.map((s: unknown) => cleanString(s, 60)).filter(Boolean).slice(0, 6)
      : ["Critical Thinking", "Communication"];

    const result = await runStructuredInteraction({
      contextLabel: "evaluating your practical response",
      systemInstruction:
        "You are a fair, transparent, non-clinical skill evaluator for SwayamSetu. Never claim to diagnose personality or mental health.",
      prompt: `Evaluate the learner's response to "${scenarioTitle}".\nContext: ${contextStory}\nResponses:\n${answersSummary}\nSkills: ${evaluatedSkills.join(", ")}`,
      schema: {
        type: "object",
        properties: {
          overallScore: { type: "integer" },
          summaryFeedback: { type: "string" },
          skillScores: {
            type: "array",
            items: {
              type: "object",
              properties: {
                skill: { type: "string" },
                score: { type: "integer" },
                reason: { type: "string" },
              },
              required: ["skill", "score", "reason"],
            },
          },
          strengths: { type: "array", items: { type: "string" } },
          missedConcepts: { type: "array", items: { type: "string" } },
          recommendations: { type: "array", items: { type: "string" } },
          disclaimer: { type: "string" },
        },
        required: [
          "overallScore",
          "summaryFeedback",
          "skillScores",
          "strengths",
          "missedConcepts",
          "recommendations",
          "disclaimer",
        ],
      },
    });

    await incrementAiStat("evaluateResponse");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not evaluate your response right now.");
  }
});

app.post("/api/ai/coach-chat", rateLimit(30, "ai-coach"), async (req, res) => {
  try {
    const userMessage = cleanString(req.body?.message, 1500);
    const learnerContext = cleanString(req.body?.learnerContext, 2000);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .slice(-10)
      .map((item: { role?: unknown; text?: unknown }) => ({
        role: (item?.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        text: cleanString(item?.text, 1500),
      }))
      .filter((m: { text: string }) => m.text.length > 0);

    if (!userMessage) {
      return res.status(400).json({ error: "Please enter a message for your AI Coach." });
    }

    const reply = await runCoachChat({ history, userMessage, learnerContext });
    await incrementAiStat("coachChat");
    res.json({ reply });
  } catch (err) {
    handleApiError(res, err, "Your AI Coach could not respond right now.");
  }
});

app.post("/api/ai/adaptive-reschedule", rateLimit(15, "ai-resched"), async (req, res) => {
  try {
    const missedActivities = cleanString(req.body?.missedActivities, 1500);
    const upcomingDates = cleanString(req.body?.upcomingDates, 500);
    const dailyMinutes = Math.max(15, Math.min(180, Number(req.body?.dailyMinutes) || 45));

    const result = await runStructuredInteraction({
      contextLabel: "building a realistic reschedule plan",
      systemInstruction:
        "You are SwayamSetu's adaptive scheduling engine. Redistribute missed learning activities realistically without overloading any single day.",
      prompt: `Daily limit: ${dailyMinutes} min.\nMissed:\n${missedActivities}\nUpcoming dates:\n${upcomingDates}`,
      schema: {
        type: "object",
        properties: {
          encouragement: { type: "string" },
          strategySummary: { type: "string" },
          assignments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                activityId: { type: "string" },
                newDate: { type: "string" },
                reason: { type: "string" },
              },
              required: ["activityId", "newDate", "reason"],
            },
          },
        },
        required: ["encouragement", "strategySummary", "assignments"],
      },
    });

    await incrementAiStat("reschedule");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not calculate a reschedule plan right now.");
  }
});

app.post("/api/ai/generate-report-insights", rateLimit(15, "ai-report"), async (req, res) => {
  try {
    const periodLabel = cleanString(req.body?.periodLabel, 80) || "January 2027";
    const statsSummary = cleanString(req.body?.statsSummary, 1600);

    const result = await runStructuredInteraction({
      contextLabel: "preparing your progress report insights",
      systemInstruction:
        "You write crisp, honest monthly and annual development reports for SwayamSetu. Remind learners that scores reflect observed practice performance, not absolute intelligence or personality.",
      prompt: `Summarize progress for ${periodLabel}:\n${statsSummary}`,
      schema: {
        type: "object",
        properties: {
          headline: { type: "string" },
          summary: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          growthAreas: { type: "array", items: { type: "string" } },
          difficultyAdjustment: { type: "string" },
          nextProgrammeAdvice: { type: "string" },
        },
        required: [
          "headline",
          "summary",
          "strengths",
          "growthAreas",
          "difficultyAdjustment",
          "nextProgrammeAdvice",
        ],
      },
    });

    await incrementAiStat("reportInsights");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not generate report insights right now.");
  }
});

// ============================================================
// ADMIN PORTAL ENDPOINTS (Firebase Google Auth + PostgreSQL RBAC)
// ============================================================

app.get("/api/admin/status", (_req, res) => {
  res.json({
    authMode: "firebase-google",
    requiresVerifiedGoogle: true,
    ownerEmailHint: getInitialAdminEmail().replace(/(^.{2}).*(@.*$)/, "$1***$2"),
    openFirstRunClaim: false,
  });
});

// Self-service account deletion (Play Store Data Safety compliance)
app.delete("/api/account", requireFirebaseAuth, rateLimit(10, "acct-delete"), async (req: AuthRequest, res) => {
  try {
    const fbUser = req.user;
    if (!fbUser?.uid) {
      return res.status(401).json({ error: "Sign-in required to delete your account." });
    }

    const dbDeleted = await deleteUserByUid(fbUser.uid);

    let authDeleted = false;
    let clientDeleteRequired = false;
    try {
      await adminAuth.deleteUser(fbUser.uid);
      authDeleted = true;
    } catch (authErr) {
      const code = (authErr as { code?: string })?.code || "";
      if (code === "auth/user-not-found") {
        authDeleted = true;
      } else {
        console.warn("Admin SDK deleteUser unavailable, falling back to client deletion:", code || authErr);
        clientDeleteRequired = true;
      }
    }

    await appendAuditLog(
      "account-owner",
      "user",
      "ACCOUNT_DELETED",
      "self-service",
      "Authenticated account and server profile deleted by owner request."
    );

    res.json({ ok: true, dbDeleted, authDeleted, clientDeleteRequired });
  } catch (err) {
    handleApiError(res, err, "Could not delete your account right now. Please sign in again and retry.");
  }
});

app.get(
  "/api/admin/overview",
  requireFirebaseAuth,
  requireAdminRole(),
  async (req: AdminAuthedRequest, res) => {
    try {
      const [config, resources, rubricRows, feedback, aiReportRows, logs, stats, adminUsers] =
        await Promise.all([
          getAdminConfig(),
          listResources(false),
          listRubrics(),
          listFeedback(),
          listAiReports(),
          listAuditLogs(),
          getAiStatsMap(),
          listUsersForAdmin(),
        ]);

      res.json({
        session: {
          uid: req.dbUser!.uid,
          email: req.dbUser!.email,
          actor: req.dbUser!.displayName || req.dbUser!.email,
          role: req.dbUser!.role,
        },
        config,
        resourceQueue: resources,
        rubrics: rubricRows,
        feedback: feedback.map((f) => ({
          id: f.id,
          timestamp: f.createdAt.toISOString(),
          userName: f.userName,
          category: f.category,
          message: f.message,
          status: f.status,
        })),
        aiReports: aiReportRows.map((r) => ({
          id: r.id,
          timestamp: r.createdAt.toISOString(),
          feature: r.feature,
          reason: r.reason,
          reportedText: r.reportedText,
          userComment: r.userComment,
          userName: r.userName,
          status: r.status,
        })),
        auditLogs: logs.map((l) => ({
          id: l.id,
          timestamp: l.timestamp.toISOString(),
          actor: l.actor,
          role: l.role,
          action: l.action,
          target: l.target,
          detail: l.detail,
        })),
        aiCallStats: stats,
        users: adminUsers.map((u) => ({
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          role: u.role,
          createdAt: u.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      handleApiError(res, err, "Could not load admin overview from database.");
    }
  }
);

app.put(
  "/api/admin/config",
  requireFirebaseAuth,
  requireAdminRole(["super_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const current = await getAdminConfig();
      const defaultModel =
        req.body?.defaultModel === "gemini-3.5-flash-lite"
          ? "gemini-3.5-flash-lite"
          : "gemini-helium";
      const updated = await updateAdminConfig({
        defaultModel,
        goalSystemPrompt: cleanString(req.body?.goalSystemPrompt, 2000) || current.goalSystemPrompt,
        coachSystemPrompt: cleanString(req.body?.coachSystemPrompt, 2000) || current.coachSystemPrompt,
        ethicsGuardrailNote: cleanString(req.body?.ethicsGuardrailNote, 1200) || current.ethicsGuardrailNote,
        allowUserResourceSubmissions: Boolean(req.body?.allowUserResourceSubmissions),
        strictLicenseVerification: Boolean(req.body?.strictLicenseVerification),
      });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "CONFIG_UPDATED",
        "admin_config",
        `Model set to ${defaultModel}; strict license=${updated.strictLicenseVerification}.`
      );
      res.json({ config: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update admin configuration.");
    }
  }
);

app.patch(
  "/api/admin/resources/:id",
  requireFirebaseAuth,
  requireAdminRole(["content_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const cfg = await getAdminConfig();
      const rows = await listResources(false);
      const existing = rows.find((r) => r.id === req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Resource record not found." });
      }
      const nextStatus = cleanString(req.body?.status, 20) as "verified" | "pending" | "rejected";
      if (nextStatus === "verified" && cfg.strictLicenseVerification) {
        const evidence = cleanString(req.body?.verificationEvidence, 400) || existing.verificationEvidence;
        if (!evidence || evidence.trim().length < 10 || !isValidSafeHttpUrl(existing.url)) {
          return res.status(400).json({
            error: "Strict licensing requires a valid URL and clear verification evidence before approval.",
          });
        }
      }
      const updated = await updateResourceStatus(req.params.id, {
        status: nextStatus === "verified" || nextStatus === "pending" || nextStatus === "rejected" ? nextStatus : existing.status as "verified" | "pending" | "rejected",
        license: typeof req.body?.license === "string" && req.body.license.trim() ? cleanString(req.body.license, 140) : undefined,
        verificationEvidence: typeof req.body?.verificationEvidence === "string" && req.body.verificationEvidence.trim() ? cleanString(req.body.verificationEvidence, 400) : undefined,
        notes: typeof req.body?.notes === "string" ? cleanString(req.body.notes, 400) : undefined,
      });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "RESOURCE_STATUS_CHANGED",
        req.params.id,
        `Marked "${existing.title}" as ${updated?.status}.`
      );
      res.json({ resource: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update resource verification status.");
    }
  }
);

app.patch(
  "/api/admin/feedback/:id",
  requireFirebaseAuth,
  requireAdminRole(["support_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const status = cleanString(req.body?.status, 20);
      if (status !== "open" && status !== "reviewed" && status !== "resolved") {
        return res.status(400).json({ error: "Invalid feedback status." });
      }
      const updated = await updateFeedbackStatus(req.params.id, status);
      if (!updated) return res.status(404).json({ error: "Feedback item not found." });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "FEEDBACK_UPDATED",
        updated.id,
        `Status set to ${status}.`
      );
      res.json({ feedback: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update feedback status.");
    }
  }
);

app.patch(
  "/api/admin/ai-reports/:id",
  requireFirebaseAuth,
  requireAdminRole(["support_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const status = cleanString(req.body?.status, 20);
      if (status !== "open" && status !== "reviewed" && status !== "resolved") {
        return res.status(400).json({ error: "Invalid report status." });
      }
      const updated = await updateAiReportStatus(req.params.id, status);
      if (!updated) return res.status(404).json({ error: "AI report not found." });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "AI_REPORT_UPDATED",
        updated.id,
        `AI report status set to ${status}.`
      );
      res.json({ report: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update AI report status.");
    }
  }
);

app.put(
  "/api/admin/rubrics/:id",
  requireFirebaseAuth,
  requireAdminRole(["assessment_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const description = cleanString(req.body?.description, 400);
      if (!description) {
        return res.status(400).json({ error: "Rubric description cannot be empty." });
      }
      const updated = await updateRubricDescription(req.params.id, description);
      if (!updated) return res.status(404).json({ error: "Rubric not found." });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "RUBRIC_UPDATED",
        updated.id,
        `Updated rubric for ${updated.skill}.`
      );
      res.json({ rubric: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update rubric.");
    }
  }
);

app.patch(
  "/api/admin/users/:id/role",
  requireFirebaseAuth,
  requireAdminRole(["super_admin"]),
  async (req: AdminAuthedRequest, res) => {
    try {
      const userId = Number(req.params.id);
      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: "Invalid user ID." });
      }
      const nextRole = cleanString(req.body?.role, 40);
      if (nextRole !== "user" && !isAdminRole(nextRole)) {
        return res.status(400).json({ error: "Invalid role." });
      }
      const updated = await updateUserRole(userId, nextRole);
      if (!updated) return res.status(404).json({ error: "User not found." });
      await appendAuditLog(
        req.dbUser!.email,
        req.dbUser!.role,
        "USER_ROLE_UPDATED",
        String(userId),
        `Set ${updated.email} role to ${updated.role}.`
      );
      res.json({ user: updated });
    } catch (err) {
      handleApiError(res, err, "Could not update user role.");
    }
  }
);

// Structured 404 for unknown API paths
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

// Serve Android Digital Asset Links directly with JSON content-type
// (express.static ignores dotfiles like .well-known by default).
app.get("/.well-known/assetlinks.json", (_req, res) => {
  const relPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(process.cwd(), "dist/.well-known/assetlinks.json")
      : path.resolve(process.cwd(), "public/.well-known/assetlinks.json");
  res.type("application/json");
  res.sendFile(relPath, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: "assetlinks.json not found." });
    }
  });
});

// Mount Vite middleware in dev or serve static dist in production
async function start() {
  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath, { dotfiles: "allow" }));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SwayamSetu server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start SwayamSetu server:", err);
  process.exit(1);
});
