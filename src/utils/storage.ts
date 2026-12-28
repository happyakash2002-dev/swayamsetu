import { AppState } from "../types.ts";
import { createDemoState, createEmptyState } from "../data/demoProfile.ts";

const PERSONAL_KEY = "swayamsetu_personal_v1";
const DEMO_KEY = "swayamsetu_demo_v1";
const ACTIVE_MODE_KEY = "swayamsetu_active_mode_v1";

export function loadActiveMode(): "personal" | "demo" {
  try {
    const val = localStorage.getItem(ACTIVE_MODE_KEY);
    return val === "demo" ? "demo" : "personal";
  } catch {
    return "personal";
  }
}

export function saveActiveMode(mode: "personal" | "demo"): void {
  try {
    localStorage.setItem(ACTIVE_MODE_KEY, mode);
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadAppState(mode: "personal" | "demo"): AppState {
  const key = mode === "demo" ? DEMO_KEY : PERSONAL_KEY;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return mode === "demo" ? createDemoState() : createEmptyState("personal");
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || typeof parsed !== "object" || !parsed.profile) {
      return mode === "demo" ? createDemoState() : createEmptyState("personal");
    }
    return { ...parsed, mode };
  } catch {
    return mode === "demo" ? createDemoState() : createEmptyState("personal");
  }
}

export function saveAppState(state: AppState): void {
  const key = state.mode === "demo" ? DEMO_KEY : PERSONAL_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(state));
    saveActiveMode(state.mode);
  } catch {
    // ignore storage errors gracefully
  }
}

export function resetDemoState(): AppState {
  const fresh = createDemoState();
  saveAppState(fresh);
  return fresh;
}

export function clearPersonalState(): AppState {
  try {
    localStorage.removeItem(PERSONAL_KEY);
  } catch {
    // ignore
  }
  return createEmptyState("personal");
}
