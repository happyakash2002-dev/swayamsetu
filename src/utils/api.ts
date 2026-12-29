async function postJson<T>(url: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

async function getJson<T>(url: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

async function putJson<T>(url: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

async function patchJson<T>(url: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

async function deleteJson<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}).`);
  }
  return data as T;
}

export const api = {
  health: () =>
    getJson<{
      ok: boolean;
      aiConfigured: boolean;
      databaseBacked?: boolean;
      authMode?: string;
    }>("/api/health"),
  approvedResources: () =>
    getJson<{ resources: Array<Record<string, unknown>> }>("/api/resources/approved"),
  submitResource: (payload: Record<string, unknown>) =>
    postJson<{ resource: Record<string, unknown> }>("/api/resources/submit", payload),
  submitFeedback: (payload: { userName: string; category: string; message: string }) =>
    postJson<{ feedback: Record<string, unknown> }>("/api/feedback", payload),
  submitAiReport: (payload: {
    feature: string;
    reason: string;
    reportedText: string;
    userComment?: string;
    userName?: string;
  }) => postJson<{ report: Record<string, unknown> }>("/api/ai/reports", payload),
  rubrics: () =>
    getJson<{
      rubrics: Array<{
        id: string;
        skill: string;
        description: string;
        criteria: Array<{ level: string; scoreRange: string; descriptor: string }>;
        updatedAt: string;
      }>;
    }>("/api/rubrics"),

  interpretGoals: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/interpret-goals", payload),
  generateProgramme: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/generate-programme", payload),
  generateChallenge: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/generate-challenge", payload),
  generateScenario: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/generate-scenario", payload),
  evaluateResponse: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/evaluate-response", payload),
  coachChat: (payload: {
    message: string;
    learnerContext: string;
    history: Array<{ role: "user" | "assistant"; text: string }>;
  }) => postJson<{ reply: string }>("/api/ai/coach-chat", payload),
  adaptiveReschedule: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/adaptive-reschedule", payload),
  generateReportInsights: <T>(payload: Record<string, unknown>) =>
    postJson<T>("/api/ai/generate-report-insights", payload),

  adminStatus: () =>
    getJson<{
      authMode: string;
      requiresVerifiedGoogle?: boolean;
      ownerEmailHint: string;
      openFirstRunClaim: boolean;
    }>("/api/admin/status"),
  deleteAccount: (token: string) =>
    deleteJson<{
      ok: boolean;
      dbDeleted: boolean;
      authDeleted: boolean;
      clientDeleteRequired?: boolean;
    }>("/api/account", token),
  adminOverview: <T>(token: string) => getJson<T>("/api/admin/overview", token),
  adminUpdateConfig: <T>(payload: Record<string, unknown>, token: string) =>
    putJson<T>("/api/admin/config", payload, token),
  adminUpdateResource: <T>(id: string, payload: Record<string, unknown>, token: string) =>
    patchJson<T>(`/api/admin/resources/${encodeURIComponent(id)}`, payload, token),
  adminUpdateFeedback: <T>(id: string, status: string, token: string) =>
    patchJson<T>(`/api/admin/feedback/${encodeURIComponent(id)}`, { status }, token),
  adminUpdateAiReport: <T>(id: string, status: string, token: string) =>
    patchJson<T>(`/api/admin/ai-reports/${encodeURIComponent(id)}`, { status }, token),
  adminUpdateRubric: <T>(id: string, description: string, token: string) =>
    putJson<T>(`/api/admin/rubrics/${encodeURIComponent(id)}`, { description }, token),
  adminUpdateUserRole: <T>(id: number, role: string, token: string) =>
    patchJson<T>(`/api/admin/users/${id}/role`, { role }, token),
};
