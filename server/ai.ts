import { GoogleGenAI } from "@google/genai";
import { getAdminConfig } from "../src/db/adminRepo.ts";

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets."
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export async function getConfiguredModel(): Promise<"gemini-helium" | "gemini-3.5-flash-lite"> {
  const cfg = await getAdminConfig();
  return cfg.defaultModel === "gemini-3.5-flash-lite"
    ? "gemini-3.5-flash-lite"
    : "gemini-helium";
}

function safeJsonParse<T>(raw: string | undefined, context: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`AI returned an empty response while ${context}.`);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function runStructuredInteraction<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  contextLabel: string;
}): Promise<T> {
  const ai = getGeminiClient();
  const model = await getConfiguredModel();

  const interaction = await ai.interactions.create({
    model,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: params.schema,
    },
  });

  return safeJsonParse<T>(interaction.output_text, params.contextLabel);
}

export async function runCoachChat(params: {
  history: { role: "user" | "assistant"; text: string }[];
  userMessage: string;
  learnerContext: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const cfg = await getAdminConfig();
  const model =
    cfg.defaultModel === "gemini-3.5-flash-lite"
      ? "gemini-3.5-flash-lite"
      : "gemini-helium";

  const systemInstruction = `${cfg.coachSystemPrompt}\n\n${cfg.ethicsGuardrailNote}\n\nActive Learner Context:\n${params.learnerContext}\n\nFormatting rules: Keep replies concise, structured with clean headings or bullet points when helpful, practical, and encouraging. Never claim to diagnose medical or psychological conditions. Never recommend paid books or paid courses — only legally free, open-access, public-domain, or Creative Commons learning material.`;

  const priorSteps = params.history.slice(-10).map((msg) =>
    msg.role === "user"
      ? {
          type: "user_input" as const,
          content: [{ type: "text" as const, text: msg.text }],
        }
      : {
          type: "model_output" as const,
          content: [{ type: "text" as const, text: msg.text }],
        }
  );

  const interaction = await ai.interactions.create({
    model,
    input: [
      ...priorSteps,
      {
        type: "user_input" as const,
        content: [{ type: "text" as const, text: params.userMessage }],
      },
    ],
    system_instruction: systemInstruction,
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("AI Coach returned an empty message. Please try again.");
  }
  return text;
}
