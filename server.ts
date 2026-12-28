import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import {
  AdminRole,
  appendAuditLog,
  createAdminSession,
  getAdminSession,
  getAdminStore,
  hasEnvPasscode,
  hashPassword,
  incrementAiStat,
  isValidSafeHttpUrl,
  revokeAdminSession,
  saveAdminStore,
  verifyEnvPasscode,
  verifyPassword,
} from "./server/adminStore.ts";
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
  const errorObj = err as { status?: number; message?: string; code?: number };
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

// Health endpoint (non-sensitive)
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== "" &&
        process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
    ),
  });
});

// Public approved resource library feed from server governance queue
app.get("/api/resources/approved", (_req, res) => {
  const store = getAdminStore();
  const approved = store.resourceQueue
    .filter((r) => r.status === "verified" && isValidSafeHttpUrl(r.url))
    .map((r) => ({ ...r }));
  res.json({ resources: approved });
});

// Allow learners to submit a free resource candidate (goes to Pending Verification)
app.post("/api/resources/submit", rateLimit(15, "res-submit"), (req, res) => {
  const store = getAdminStore();
  if (!store.config.allowUserResourceSubmissions) {
    return res.status(403).json({ error: "Resource submissions are currently paused by an administrator." });
  }
  const title = cleanString(req.body?.title, 180);
  const creator = cleanString(req.body?.creator, 140);
  const platform = cleanString(req.body?.platform, 100);
  const url = cleanString(req.body?.url, 500);
  const category = cleanString(req.body?.category, 80);
  const format = cleanString(req.body?.format, 40) || "article";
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

  const record = {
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
    ownershipClass: "third_party_licensed" as const,
    commercialUseAllowed: false,
    lastVerifiedDate: new Date().toISOString().slice(0, 10),
    status: "pending" as const,
    submittedBy,
    notes: "Awaiting administrator licence verification.",
  };

  store.resourceQueue.unshift(record);
  saveAdminStore(store);
  appendAuditLog(submittedBy, "support_admin", "RESOURCE_SUBMITTED", record.id, `Submitted "${title}" (${license}).`);
  res.status(201).json({ resource: record });
});

// Learner feedback submission
app.post("/api/feedback", rateLimit(15, "feedback"), (req, res) => {
  const userName = cleanString(req.body?.userName, 100) || "Learner";
  const category = cleanString(req.body?.category, 80) || "General";
  const message = cleanString(req.body?.message, 1200);
  if (!message) {
    return res.status(400).json({ error: "Feedback message cannot be empty." });
  }
  const store = getAdminStore();
  const entry = {
    id: `fb-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    userName,
    category,
    message,
    status: "open" as const,
  };
  store.feedback.unshift(entry);
  if (store.feedback.length > 200) store.feedback = store.feedback.slice(0, 200);
  saveAdminStore(store);
  res.status(201).json({ feedback: entry });
});

// Public read-only rubrics so learners see transparent evaluation criteria
app.get("/api/rubrics", (_req, res) => {
  const store = getAdminStore();
  res.json({ rubrics: store.rubrics });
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

    const store = getAdminStore();
    const result = await runStructuredInteraction({
      contextLabel: "interpreting your goals",
      systemInstruction: `${store.config.goalSystemPrompt}\n${store.config.ethicsGuardrailNote}\nReturn valid JSON matching the exact schema.`,
      prompt: `Analyze these three open-ended learner entries:\n1. What they want to learn/develop: "${learnInput || "(empty)"}"\n2. What skills/abilities they want to improve: "${skillsInput || "(empty)"}"\n3. What they want to become/accomplish: "${becomeInput || "(empty)"}"\n\nLearner profile: ${profileSummary || "Not specified"}\n\nIdentify underlying subjects, convert ambitions into 3 to 5 clear measurable objectives, detect overlapping skills, flag unrealistic timelines or scope conflicts, and ask clarifying questions for any ambiguous or ethically sensitive phrasing (for example, if someone mentions 'manipulative', ask whether they mean ethical persuasion, social intelligence, or recognizing manipulation). Keep every objective ethical, practical, and tailored to zero-cost learning.`,
      schema: {
        type: "object",
        properties: {
          summary: { type: "string", description: "Warm 2-sentence summary of the learner's overall direction." },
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

    incrementAiStat("interpretGoals");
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

    const store = getAdminStore();
    const result = await runStructuredInteraction({
      contextLabel: "generating your personalized roadmap",
      systemInstruction: `${store.config.goalSystemPrompt}\n${store.config.ethicsGuardrailNote}\nAll suggested activities must rely solely on legally free, open-access, public-domain, or Creative Commons learning material. Do NOT invent fake URLs — leave suggestedResourceQuery descriptive so the app links verified free repositories or marks candidates pending review.`,
      prompt: `Generate a structured learning programme starting on ${startDate} for duration "${durationLabel}" (${dailyMinutes} min/day).\nLearner profile: ${profileSummary}\nPreferred formats: ${formatsSummary || "All open formats"}\nClarifications: ${clarificationAnswers || "None"}\nApproved objectives: ${JSON.stringify(objectives)}\n\nCreate:\n- A motivating programme title and overview\n- Up to 3 dynamic monthly themes with themeMotif chosen strictly from: marketing, psychology, finance, agriculture, tech, leadership, science, humanities\n- 4 weekly milestones\n- 14 focused daily activities starting sequentially from ${startDate} covering topics, objectives, key concepts, practical exercise, format, and suggested resource title/platform (SWAYAM, NPTEL, OpenStax, MIT OpenCourseWare, Khan Academy, Project Gutenberg, arXiv, Wikimedia, or verified public podcasts/YouTube lectures).`,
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
                monthKey: { type: "string", description: "YYYY-MM format" },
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
                dateOffset: { type: "integer", description: "0 for startDate, 1 for next day, etc." },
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

    incrementAiStat("generateProgramme");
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
        "You design joyful, thought-provoking Brain Arena challenges for SwayamSetu. Make challenges feel like detective cases, negotiations, strategy simulations, riddles, or debates—never dry school exams. Provide crisp explanations and actionable takeaways.",
      prompt: `Create a "${category}" challenge at "${difficulty}" difficulty in mode "${mode}" aligned with these learner goals: ${goalsSummary || "critical thinking, communication, decision-making"}.\nIf mode is "written", include 0 options and a strong reflection prompt plus idealKeyPoints.\nIf mode is "choice", include 4 plausible options where one is best (0-indexed correctIndex) and explain why the other options fall short.`,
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

    incrementAiStat("generateChallenge");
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

    const store = getAdminStore();
    const rubricSkills = store.rubrics.map((r) => r.skill).join(", ");

    const result = await runStructuredInteraction({
      contextLabel: "building your real-life assessment scenario",
      systemInstruction:
        "You design realistic, ethical practical scenario assessments for SwayamSetu. Test whether the learner can apply concepts in real life (work, finance, relationships, leadership, reasoning). Never make clinical or psychological diagnoses.",
      prompt: `Generate a ${type} practical assessment scenario.\nLearner goals: ${goalsSummary || "leadership, communication, critical thinking"}\nRecent topics studied: ${recentTopics || "fundamentals"}\nSkills needing reinforcement: ${weakSkills || "balanced"}\nRubric skills available: ${rubricSkills}\n\nCreate 3 connected steps or questions mixing decision-making and applied reflection. Provide transparent evaluation criteria.`,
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

    incrementAiStat("generateScenario");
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
        "You are a fair, transparent, non-clinical skill evaluator for SwayamSetu. Score observed performance on practical scenarios using explicit rubrics. Explain strengths, blind spots, and specific next-step advice. Never claim to diagnose personality or mental health.",
      prompt: `Evaluate the learner's response to "${scenarioTitle}".\nScenario context: ${contextStory}\nLearner responses:\n${answersSummary}\nSkills to score: ${evaluatedSkills.join(", ")}\n\nProvide an overall score (0-100), per-skill scores with short justifications, what worked well, missed concepts, and concrete recommendations for the next week.`,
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

    incrementAiStat("evaluateResponse");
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
    incrementAiStat("coachChat");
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
        "You are SwayamSetu's adaptive scheduling engine. Redistribute missed learning activities realistically without overloading any single day. Never punish or mark the learner as failed.",
      prompt: `Daily limit: ${dailyMinutes} min.\nMissed activities to redistribute:\n${missedActivities}\nAvailable upcoming dates (YYYY-MM-DD):\n${upcomingDates}\n\nPropose a calm, encouraging recovery note and map each missed activity id to a realistic new date.`,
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
                newDate: { type: "string", description: "YYYY-MM-DD" },
                reason: { type: "string" },
              },
              required: ["activityId", "newDate", "reason"],
            },
          },
        },
        required: ["encouragement", "strategySummary", "assignments"],
      },
    });

    incrementAiStat("reschedule");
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
      prompt: `Summarize progress for ${periodLabel} using these learner metrics:\n${statsSummary}\n\nReturn an executive summary, top 3 strengths, top 2 focus areas for growth, next month's adaptive difficulty suggestion, and next-programme recommendations.`,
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

    incrementAiStat("reportInsights");
    res.json(result);
  } catch (err) {
    handleApiError(res, err, "Could not generate report insights right now.");
  }
});

// ============================================================
// ADMIN PORTAL ENDPOINTS (Role-Protected + First-Run Claim)
// ============================================================

app.get("/api/admin/status", (_req, res) => {
  const store = getAdminStore();
  const envConfigured = hasEnvPasscode();
  const claimed = Boolean(store.credentialHash && store.credentialSalt);
  res.json({
    envConfigured,
    needsClaim: !envConfigured && !claimed,
    claimed,
  });
});

app.post("/api/admin/claim", rateLimit(10, "admin-claim"), (req, res) => {
  if (hasEnvPasscode()) {
    return res.status(409).json({
      error: "An environment ADMIN_PASSCODE is already configured. Please sign in instead.",
    });
  }
  const store = getAdminStore();
  if (store.credentialHash && store.credentialSalt) {
    return res.status(409).json({
      error: "Admin access has already been claimed. Please sign in.",
    });
  }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const actor = cleanString(req.body?.actor, 80) || "Owner Admin";
  if (password.length < 8) {
    return res.status(400).json({ error: "Please choose an admin password of at least 8 characters." });
  }
  const { hash, salt } = hashPassword(password);
  store.credentialHash = hash;
  store.credentialSalt = salt;
  store.claimedAt = new Date().toISOString();
  saveAdminStore(store);

  const session = createAdminSession("super_admin", actor);
  appendAuditLog(actor, "super_admin", "ADMIN_CLAIMED", "admin-auth", "Initial admin password claimed.");
  res.json({
    token: session.token,
    role: session.role,
    actor: session.actor,
    expiresAt: session.expiresAt,
  });
});

const VALID_ROLES: AdminRole[] = [
  "super_admin",
  "content_admin",
  "assessment_admin",
  "support_admin",
];

app.post("/api/admin/login", rateLimit(10, "admin-login"), (req, res) => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const requestedRole = cleanString(req.body?.role, 40) as AdminRole;
  const actor = cleanString(req.body?.actor, 80) || "Administrator";
  const role: AdminRole = VALID_ROLES.includes(requestedRole) ? requestedRole : "super_admin";

  if (!password) {
    return res.status(400).json({ error: "Please enter the administrator password." });
  }

  const store = getAdminStore();
  let ok = false;
  if (hasEnvPasscode()) {
    ok = verifyEnvPasscode(password);
  } else if (store.credentialHash && store.credentialSalt) {
    ok = verifyPassword(password, store.credentialHash, store.credentialSalt);
  } else {
    return res.status(409).json({ error: "No admin password is set yet. Please complete first-run setup." });
  }

  if (!ok) {
    appendAuditLog(actor, role, "LOGIN_FAILED", "admin-auth", "Incorrect admin password supplied.");
    return res.status(401).json({ error: "Invalid administrator password." });
  }

  const session = createAdminSession(role, actor);
  appendAuditLog(actor, role, "LOGIN_SUCCESS", "admin-auth", `Signed in as ${role}.`);
  res.json({
    token: session.token,
    role: session.role,
    actor: session.actor,
    expiresAt: session.expiresAt,
  });
});

app.post("/api/admin/logout", (req, res) => {
  const session = getAdminSession(req.headers.authorization);
  if (session) {
    appendAuditLog(session.actor, session.role, "LOGOUT", "admin-auth", "Admin signed out.");
  }
  revokeAdminSession(req.headers.authorization);
  res.json({ ok: true });
});

function requireAdmin(allowedRoles?: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = getAdminSession(req.headers.authorization);
    if (!session) {
      return res.status(401).json({ error: "Administrator sign-in required." });
    }
    if (allowedRoles && session.role !== "super_admin" && !allowedRoles.includes(session.role)) {
      return res.status(403).json({ error: `Your role (${session.role}) does not have permission for this action.` });
    }
    (req as Request & { adminSession?: typeof session }).adminSession = session;
    next();
  };
}

app.get("/api/admin/overview", requireAdmin(), (req, res) => {
  const store = getAdminStore();
  const session = (req as Request & { adminSession: ReturnType<typeof getAdminSession> }).adminSession!;
  res.json({
    session: { role: session.role, actor: session.actor, expiresAt: session.expiresAt },
    config: store.config,
    resourceQueue: store.resourceQueue,
    rubrics: store.rubrics,
    feedback: store.feedback,
    auditLogs: store.auditLogs.slice(0, 60),
    aiCallStats: store.aiCallStats,
  });
});

app.put("/api/admin/config", requireAdmin(["super_admin"]), (req, res) => {
  const store = getAdminStore();
  const session = (req as Request & { adminSession: ReturnType<typeof getAdminSession> }).adminSession!;
  const defaultModel =
    req.body?.defaultModel === "gemini-3.5-flash-lite" ? "gemini-3.5-flash-lite" : "gemini-helium";
  store.config = {
    defaultModel,
    goalSystemPrompt: cleanString(req.body?.goalSystemPrompt, 2000) || store.config.goalSystemPrompt,
    coachSystemPrompt: cleanString(req.body?.coachSystemPrompt, 2000) || store.config.coachSystemPrompt,
    ethicsGuardrailNote: cleanString(req.body?.ethicsGuardrailNote, 1200) || store.config.ethicsGuardrailNote,
    allowUserResourceSubmissions: Boolean(req.body?.allowUserResourceSubmissions),
    strictLicenseVerification: Boolean(req.body?.strictLicenseVerification),
    updatedAt: new Date().toISOString(),
  };
  saveAdminStore(store);
  appendAuditLog(
    session.actor,
    session.role,
    "CONFIG_UPDATED",
    "ai-config",
    `Model set to ${defaultModel}; strict license=${store.config.strictLicenseVerification}.`
  );
  res.json({ config: store.config });
});

app.patch("/api/admin/resources/:id", requireAdmin(["content_admin"]), (req, res) => {
  const store = getAdminStore();
  const session = (req as Request & { adminSession: ReturnType<typeof getAdminSession> }).adminSession!;
  const target = store.resourceQueue.find((r) => r.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: "Resource record not found." });
  }
  const nextStatus = cleanString(req.body?.status, 20);
  if (nextStatus === "verified" || nextStatus === "pending" || nextStatus === "rejected") {
    if (nextStatus === "verified" && store.config.strictLicenseVerification) {
      const evidence = cleanString(req.body?.verificationEvidence, 400) || target.verificationEvidence;
      if (!evidence || evidence.trim().length < 10 || !isValidSafeHttpUrl(target.url)) {
        return res.status(400).json({
          error: "Strict licensing requires a valid URL and clear verification evidence before approval.",
        });
      }
      target.verificationEvidence = evidence;
    }
    target.status = nextStatus;
  }
  if (typeof req.body?.license === "string" && req.body.license.trim()) {
    target.license = cleanString(req.body.license, 140);
  }
  if (typeof req.body?.notes === "string") {
    target.notes = cleanString(req.body.notes, 400);
  }
  target.lastVerifiedDate = new Date().toISOString().slice(0, 10);
  saveAdminStore(store);
  appendAuditLog(
    session.actor,
    session.role,
    "RESOURCE_STATUS_CHANGED",
    target.id,
    `Marked "${target.title}" as ${target.status}.`
  );
  res.json({ resource: target });
});

app.patch("/api/admin/feedback/:id", requireAdmin(["support_admin"]), (req, res) => {
  const store = getAdminStore();
  const session = (req as Request & { adminSession: ReturnType<typeof getAdminSession> }).adminSession!;
  const fb = store.feedback.find((f) => f.id === req.params.id);
  if (!fb) return res.status(404).json({ error: "Feedback item not found." });
  const status = cleanString(req.body?.status, 20);
  if (status === "open" || status === "reviewed" || status === "resolved") {
    fb.status = status;
  }
  saveAdminStore(store);
  appendAuditLog(session.actor, session.role, "FEEDBACK_UPDATED", fb.id, `Status set to ${fb.status}.`);
  res.json({ feedback: fb });
});

app.put("/api/admin/rubrics/:id", requireAdmin(["assessment_admin"]), (req, res) => {
  const store = getAdminStore();
  const session = (req as Request & { adminSession: ReturnType<typeof getAdminSession> }).adminSession!;
  const rubric = store.rubrics.find((r) => r.id === req.params.id);
  if (!rubric) return res.status(404).json({ error: "Rubric not found." });
  if (typeof req.body?.description === "string" && req.body.description.trim()) {
    rubric.description = cleanString(req.body.description, 400);
  }
  rubric.updatedAt = new Date().toISOString();
  saveAdminStore(store);
  appendAuditLog(session.actor, session.role, "RUBRIC_UPDATED", rubric.id, `Updated rubric for ${rubric.skill}.`);
  res.json({ rubric });
});

// Return structured 404 JSON for unmatched API endpoints
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

// Mount Vite middleware in dev or serve static dist in production
async function start() {
  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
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
