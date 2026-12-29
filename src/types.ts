export type NavSection =
  | "home"
  | "goals"
  | "calendar"
  | "library"
  | "arena"
  | "assessments"
  | "progress"
  | "coach"
  | "settings"
  | "privacy"
  | "delete-account"
  | "admin";

export type LearningFormat =
  | "books"
  | "youtube"
  | "podcasts"
  | "documentaries"
  | "web_series"
  | "courses"
  | "papers"
  | "practical";

export type SkillLevel = "beginner" | "intermediate" | "advanced";

export type ProgrammeDuration =
  | "1_week"
  | "1_month"
  | "3_months"
  | "6_months"
  | "1_year"
  | "custom";

export type ThemeMotif =
  | "marketing"
  | "psychology"
  | "finance"
  | "agriculture"
  | "tech"
  | "leadership"
  | "science"
  | "humanities";

export interface UserProfile {
  fullName: string;
  ageOrDob?: string;
  country?: string;
  state?: string;
  city?: string;
  preferredLanguage: string;
  educationLevel: string;
  academicBackground: string;
  occupation: string;
  dailyMinutes: number;
  preferredLearningTime: "morning" | "afternoon" | "evening" | "flexible";
  knowledgeLevel: SkillLevel;
  avatarId: string;
  email?: string;
  notificationsEnabled: boolean;
  reminderTime: string;
  highContrast: boolean;
  reducedMotion: boolean;
  fontScale: "normal" | "lg" | "xl";
}

export interface GoalInputs {
  learnInput: string;
  skillsInput: string;
  becomeInput: string;
}

export interface ClarificationQuestion {
  id: string;
  term: string;
  question: string;
  options: string[];
  answer?: string;
}

export interface LearningObjective {
  id: string;
  title: string;
  category: string;
  description: string;
  measurableOutcome: string;
  suggestedLevel: SkillLevel;
  sourceBox: "learn" | "skills" | "become" | "combined";
  underlyingSkills: string[];
  status: "active" | "paused" | "completed";
  selectedFormats: LearningFormat[];
}

export interface GoalInterpretation {
  summary: string;
  objectives: LearningObjective[];
  overlappingSkills: string[];
  timelineNotes: string[];
  clarificationQuestions: ClarificationQuestion[];
  approvedAt?: string;
}

export interface MonthlyTheme {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  themeTitle: string;
  focusSummary: string;
  motif: ThemeMotif;
}

export interface WeeklyMilestone {
  week: number;
  title: string;
  goalOutcome: string;
}

export interface CalendarActivity {
  id: string;
  date: string; // YYYY-MM-DD
  originalDate: string;
  goalCategory: string;
  topic: string;
  objective: string;
  durationMinutes: number;
  format: string;
  resourceId?: string;
  resourceTitle: string;
  resourcePlatform: string;
  resourceUrl?: string;
  resourceVerified: boolean;
  keyConcepts: string[];
  practicalExercise: string;
  isChallengeDay: boolean;
  linkOpened: boolean;
  completed: boolean;
  completedAt?: string;
  notes: string;
  rescheduleHistory: { from: string; to: string; reason: string; at: string }[];
}

export interface Programme {
  id: string;
  title: string;
  overview: string;
  duration: ProgrammeDuration;
  durationLabel: string;
  customDays?: number;
  startDate: string;
  monthlyThemes: MonthlyTheme[];
  weeklyMilestones: WeeklyMilestone[];
  paused: boolean;
  createdAt: string;
}

export interface LearningResource {
  id: string;
  title: string;
  creator: string;
  platform: string;
  url: string;
  category: string;
  format: LearningFormat;
  durationLabel: string;
  description: string;
  keyTakeaways: string[];
  license: string;
  verificationEvidence: string;
  attribution: string;
  ownershipClass: "third_party_licensed" | "public_domain" | "platform_created" | "ai_generated";
  commercialUseAllowed: boolean;
  lastVerifiedDate: string;
  status: "verified" | "pending" | "rejected";
}

export interface ArenaChallenge {
  id: string;
  title: string;
  category: string;
  difficulty: SkillLevel;
  mode: "choice" | "written";
  xpReward: number;
  timeLimitSeconds: number;
  storySetup: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  idealKeyPoints: string[];
  explanation: string;
  skillTag: string;
}

export interface ChallengeAttempt {
  id: string;
  challengeId: string;
  title: string;
  category: string;
  skillTag: string;
  score: number;
  xpEarned: number;
  passed: boolean;
  completedAt: string;
}

export interface ScenarioStep {
  id: string;
  mode: "choice" | "written";
  prompt: string;
  options: string[];
  bestOptionIndex: number;
  rubricHint: string;
}

export interface AssessmentScenario {
  id: string;
  title: string;
  type: "daily" | "weekly" | "monthly";
  domain: string;
  contextStory: string;
  evaluatedSkills: string[];
  steps: ScenarioStep[];
}

export interface AssessmentEvaluation {
  overallScore: number;
  summaryFeedback: string;
  skillScores: { skill: string; score: number; reason: string }[];
  strengths: string[];
  missedConcepts: string[];
  recommendations: string[];
  disclaimer: string;
}

export interface AssessmentAttempt {
  id: string;
  scenarioId: string;
  title: string;
  type: "daily" | "weekly" | "monthly";
  domain: string;
  date: string;
  evaluation: AssessmentEvaluation;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: "trophy" | "flame" | "compass" | "brain" | "shield" | "book" | "star";
  unlockedAt?: string;
}

export interface ReportInsights {
  periodLabel: string;
  headline: string;
  summary: string;
  strengths: string[];
  growthAreas: string[];
  difficultyAdjustment: string;
  nextProgrammeAdvice: string;
  generatedAt: string;
}

export interface AppState {
  version: number;
  mode: "personal" | "demo";
  hasCompletedOnboarding: boolean;
  onboardingStep: number; // 0 welcome, 1 profile, 2 preferences, 3 goals, 4 interpret, 5 duration & formats
  profile: UserProfile;
  goalInputs: GoalInputs;
  interpretation: GoalInterpretation | null;
  programme: Programme | null;
  activities: CalendarActivity[];
  xp: number;
  streakDays: number;
  lastActiveDate: string;
  challengeAttempts: ChallengeAttempt[];
  assessmentAttempts: AssessmentAttempt[];
  unlockedBadgeIds: string[];
  coachMessages: CoachMessage[];
  savedReportInsights: ReportInsights | null;
  skillScores: Record<string, number>;
}
