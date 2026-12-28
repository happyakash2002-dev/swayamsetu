export interface LevelInfo {
  tier: number;
  title: string;
  minXp: number;
  nextXp: number;
  progressPct: number;
}

export const LEVELS: { tier: number; title: string; minXp: number; maxXp: number }[] = [
  { tier: 1, title: "Beginner Explorer", minXp: 0, maxXp: 300 },
  { tier: 2, title: "Curious Thinker", minXp: 300, maxXp: 800 },
  { tier: 3, title: "Strategic Mind", minXp: 800, maxXp: 1600 },
  { tier: 4, title: "Critical Thinker", minXp: 1600, maxXp: 2800 },
  { tier: 5, title: "Master Learner", minXp: 2800, maxXp: 4500 },
  { tier: 6, title: "Exceptional Executor", minXp: 4500, maxXp: 7000 },
];

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.round(xp));
  const current =
    [...LEVELS].reverse().find((lvl) => safeXp >= lvl.minXp) || LEVELS[0];
  const span = Math.max(1, current.maxXp - current.minXp);
  const progressPct = Math.min(100, Math.round(((safeXp - current.minXp) / span) * 100));
  return {
    tier: current.tier,
    title: current.title,
    minXp: current.minXp,
    nextXp: current.maxXp,
    progressPct,
  };
}
