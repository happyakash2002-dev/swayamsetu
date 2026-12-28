import { ArenaChallenge, AssessmentScenario, Badge } from "../types.ts";

export const ALL_BADGES: Badge[] = [
  {
    id: "quick_learner",
    title: "Quick Learner",
    description: "Completed your first Brain Arena challenge.",
    icon: "star",
  },
  {
    id: "streak_7",
    title: "7-Day Momentum",
    description: "Kept your learning rhythm alive for 7 consecutive days.",
    icon: "flame",
  },
  {
    id: "streak_12",
    title: "Steady Climber",
    description: "Reached a 12-day learning streak.",
    icon: "trophy",
  },
  {
    id: "critical_mind",
    title: "Critical Mind",
    description: "Scored 80% or higher on a real-life scenario assessment.",
    icon: "brain",
  },
  {
    id: "open_explorer",
    title: "Open Explorer",
    description: "Explored 5 verified zero-cost learning activities.",
    icon: "book",
  },
  {
    id: "ethical_leader",
    title: "Ethical Leader",
    description: "Demonstrated strong empathy and ethical judgement in roleplay.",
    icon: "shield",
  },
  {
    id: "pathfinder",
    title: "Goal Pathfinder",
    description: "Approved a personalized AI-interpreted roadmap.",
    icon: "compass",
  },
];

export const ARENA_CATEGORIES = [
  { id: "Puzzles", label: "Puzzles", desc: "Lateral thinking & patterns", gradient: "from-[#0EA5E9] to-[#2563EB]" },
  { id: "Quizzes", label: "Quizzes", desc: "Rapid-fire concept mastery", gradient: "from-[#8B5CF6] to-[#6366F1]" },
  { id: "Simulations", label: "Simulations", desc: "Business & life trade-offs", gradient: "from-[#10B981] to-[#059669]" },
  { id: "Logic", label: "Logic", desc: "Fallacies & structured proof", gradient: "from-[#F59E0B] to-[#D97706]" },
  { id: "Debate", label: "Debate", desc: "Steel-manning & ethics", gradient: "from-[#3B4FE4] to-[#1E2A78]" },
  { id: "Memory", label: "Memory", desc: "Recall & mental hooks", gradient: "from-[#EC4899] to-[#BE185D]" },
  { id: "Strategy", label: "Strategy", desc: "Negotiation & long-term wins", gradient: "from-[#14B8A6] to-[#0F766E]" },
  { id: "Mystery Detective", label: "Mystery", desc: "Clue analysis & deduction", gradient: "from-[#D97706] to-[#92400E]" },
];

export const INITIAL_CHALLENGES: ArenaChallenge[] = [
  {
    id: "ch-mystery-drop",
    title: "The Mystery of the Vanishing Sign-Ups",
    category: "Mystery Detective",
    difficulty: "intermediate",
    mode: "choice",
    xpReward: 100,
    timeLimitSeconds: 180,
    storySetup:
      "A local sustainable-farming cooperative saw 40% more website visits after an outreach campaign, yet weekly sign-ups dropped by 22%. No bugs were reported, and pricing did not change.",
    prompt: "As the lead strategist, which clue should you inspect FIRST before changing the campaign?",
    options: [
      "Double the social media ad budget immediately to recover volume.",
      "Compare bounce rates and form abandonment between new campaign visitors and prior visitors.",
      "Blame the content team and pause all educational posts for a month.",
      "Rewrite the homepage slogan based on your personal favorite phrase.",
    ],
    correctIndex: 1,
    idealKeyPoints: [
      "Isolate traffic quality vs. conversion friction",
      "Measure where users actually drop off",
      "Avoid reactive spending before diagnosing root cause",
    ],
    explanation:
      "When traffic rises while conversions fall, audience mismatch or page friction is the prime suspect. Inspecting funnel drop-off segments pinpoints whether visitors wanted something different or got stuck on the form—saving budget and protecting trust.",
    skillTag: "Critical Thinking",
  },
  {
    id: "ch-negotiation-delay",
    title: "The Delayed Payment Negotiation",
    category: "Strategy",
    difficulty: "intermediate",
    mode: "written",
    xpReward: 120,
    timeLimitSeconds: 240,
    storySetup:
      "Your long-term client is 28 days late on an invoice, but they represent 35% of your team's recurring projects. You need cash flow stabilized without damaging the partnership.",
    prompt: "Draft the exact opening message you would send to the client (3–5 sentences). Aim for calm clarity, mutual respect, and a concrete next step.",
    options: [],
    correctIndex: 0,
    idealKeyPoints: [
      "Acknowledge the valued partnership without passive aggression",
      "State the exact invoice fact calmly and clearly",
      "Invite visibility into any blocker and propose a clear payment schedule",
    ],
    explanation:
      "High-trust negotiation separates the people from the problem. Calmly stating facts, expressing commitment to the relationship, and offering a concrete resolution path (e.g., split payment date) protects both liquidity and goodwill.",
    skillTag: "Communication",
  },
  {
    id: "ch-logic-bias",
    title: "Spot the Hidden Fallacy",
    category: "Logic",
    difficulty: "beginner",
    mode: "choice",
    xpReward: 80,
    timeLimitSeconds: 120,
    storySetup:
      "In a strategy meeting, a teammate says: 'Every successful founder I read about woke up at 5 AM, so waking up at 5 AM will make our startup profitable.'",
    prompt: "Which reasoning error is present in this statement?",
    options: [
      "Survivorship bias and confusing correlation with causation.",
      "False equivalence between two unrelated budgets.",
      "Ad hominem attack against the engineering team.",
      "Circular definition of profitability.",
    ],
    correctIndex: 0,
    idealKeyPoints: [
      "Correlation does not imply causation",
      "Ignores founders who woke up at 5 AM and did not succeed",
    ],
    explanation:
      "We only hear stories of visible winners (survivorship bias) and assume one shared habit caused the outcome (correlation vs. causation). Good critical thinkers test underlying mechanisms like focus time and energy rather than copying surface routines.",
    skillTag: "Logical Reasoning",
  },
  {
    id: "ch-debate-ethics",
    title: "Ethical Persuasion Dilemma",
    category: "Debate",
    difficulty: "intermediate",
    mode: "choice",
    xpReward: 100,
    timeLimitSeconds: 150,
    storySetup:
      "Your team suggests adding a fake countdown timer ('Only 2 seats left!') to a free community workshop page to boost registrations.",
    prompt: "Which response balances growth goals with ethical judgement?",
    options: [
      "Approve the fake timer as long as no one charges money.",
      "Replace urgency tricks with real capacity transparency and clear learner outcomes.",
      "Hide the disclaimer in tiny footer text so sign-ups stay high.",
      "Run the fake timer only on weekends when fewer peers notice.",
    ],
    correctIndex: 1,
    idealKeyPoints: [
      "Transparency compounds trust over time",
      "Authentic value outperforms manipulative dark patterns",
    ],
    explanation:
      "False scarcity erodes credibility the moment learners discover it. Real social proof—clear outcomes, genuine seat limits, and peer stories—drives stronger attendance and lasting reputation.",
    skillTag: "Ethical Judgement",
  },
  {
    id: "ch-finance-priority",
    title: "First-Salary Allocation Sprint",
    category: "Simulations",
    difficulty: "beginner",
    mode: "choice",
    xpReward: 90,
    timeLimitSeconds: 150,
    storySetup:
      "You earn ₹40,000/month with ₹22,000 in essential rent and food, ₹6,000 in high-interest credit debt, and no emergency fund yet. A friend invites you to invest ₹12,000 immediately in a volatile speculative asset.",
    prompt: "What is the most resilient financial priority for this month?",
    options: [
      "Put all ₹18,000 left over into the speculative asset for fast gains.",
      "Ignore essentials temporarily to clear the credit debt in one shot.",
      "Build a starter emergency buffer while directing steady surplus to high-interest debt.",
      "Spend the surplus on lifestyle upgrades since income will rise later.",
    ],
    correctIndex: 2,
    idealKeyPoints: [
      "Protect downside before chasing volatile upside",
      "High-interest debt compounds against you faster than most safe returns",
    ],
    explanation:
      "A small emergency cushion stops unexpected expenses from pushing you deeper into high-interest debt, while systematically paying down expensive debt gives a guaranteed effective return.",
    skillTag: "Decision-Making",
  },
  {
    id: "ch-memory-hooks",
    title: "Feynman Recall Challenge",
    category: "Memory",
    difficulty: "beginner",
    mode: "written",
    xpReward: 85,
    timeLimitSeconds: 180,
    storySetup:
      "Active recall beats passive re-reading by forcing your brain to reconstruct knowledge from scratch.",
    prompt: "Explain a concept you learned recently (in psychology, tech, finance, marketing, or any field) as if teaching a curious 12-year-old in 3 sentences.",
    options: [],
    correctIndex: 0,
    idealKeyPoints: [
      "Uses simple everyday language without jargon",
      "Connects the idea to a concrete analogy or example",
      "Preserves the core truth accurately",
    ],
    explanation:
      "Whenever you struggle to simplify an idea, you have discovered the exact gap in your understanding. Explaining clearly is the fastest path from reading to mastery.",
    skillTag: "Communication",
  },
];

export const INITIAL_SCENARIOS: AssessmentScenario[] = [
  {
    id: "sc-client-proposal",
    title: "Unhappy Client Proposal Review",
    type: "daily",
    domain: "Communication & Leadership",
    contextStory:
      "Midway through presenting your team's project proposal, a key client interrupts: 'This feels disconnected from what we actually need. I don't think your team listened during our last meeting.' The room goes quiet.",
    evaluatedSkills: ["Communication", "Emotional Regulation", "Problem-Solving", "Leadership"],
    steps: [
      {
        id: "s1",
        mode: "choice",
        prompt: "What is your immediate response in the room?",
        options: [
          "Listen calmly and ask which specific expectations feel unmet before defending anything.",
          "Defend your proposal aggressively by pointing to the original meeting notes.",
          "Offer an instant discount or compromise without diagnosing the gap.",
          "Ignore the criticism and rush to finish the remaining slides.",
        ],
        bestOptionIndex: 0,
        rubricHint: "High scores demonstrate calm de-escalation, curiosity, and active listening.",
      },
      {
        id: "s2",
        mode: "written",
        prompt: "Write the 2–3 sentences you would say next to invite clarity and rebuild confidence.",
        options: [],
        bestOptionIndex: 0,
        rubricHint: "Validate their perspective without over-apologizing, then ask one focused clarifying question.",
      },
    ],
  },
  {
    id: "sc-public-criticism",
    title: "Responding to Public Criticism",
    type: "weekly",
    domain: "Emotional Intelligence & Ethics",
    contextStory:
      "During a cross-team review, a peer openly criticizes an error in your weekly data report in front of senior leadership. Part of their critique is valid, and part relies on outdated assumptions.",
    evaluatedSkills: ["Emotional Regulation", "Critical Thinking", "Communication", "Ethical Judgement"],
    steps: [
      {
        id: "s1",
        mode: "choice",
        prompt: "Which opening approach protects both your credibility and team trust?",
        options: [
          "Own the valid portion concisely, thank them for catching it, and gently clarify the outdated assumption with evidence.",
          "Attack their own past mistakes so leadership shifts attention away from you.",
          "Say nothing at all and complain privately to colleagues afterward.",
          "Blame a junior teammate for sending the spreadsheet late.",
        ],
        bestOptionIndex: 0,
        rubricHint: "Accountability paired with calm evidence signals mature leadership.",
      },
      {
        id: "s2",
        mode: "written",
        prompt: "Describe one practical system you would put in place this week so the same error cannot repeat.",
        options: [],
        bestOptionIndex: 0,
        rubricHint: "Convert criticism into a durable checklist, peer review, or automated validation step.",
      },
    ],
  },
  {
    id: "sc-team-deadline",
    title: "Missed Team Project Deadline",
    type: "monthly",
    domain: "Leadership, Strategy & Decision-Making",
    contextStory:
      "Your four-person team misses an important milestone by three days. Morale is low, one member feels overwhelmed, and leadership expects a recovery update by 5 PM.",
    evaluatedSkills: ["Leadership", "Empathy", "Decision-Making", "Practical Application"],
    steps: [
      {
        id: "s1",
        mode: "choice",
        prompt: "What sequence of actions best addresses both today's delivery and next month's team health?",
        options: [
          "Escalate blame upward immediately so leadership knows it wasn't your fault.",
          "Hold a short calm huddle to triage remaining work, check blockers with empathy, and send a realistic revised plan upward.",
          "Cancel all communication with leadership until everything is silently finished.",
          "Require everyone to pull an all-nighter with no prioritization.",
        ],
        bestOptionIndex: 1,
        rubricHint: "Effective leaders combine transparent upward updates with supportive execution triage.",
      },
      {
        id: "s2",
        mode: "written",
        prompt: "Draft a brief 4-sentence status update for leadership explaining impact, recovery timeline, and prevention steps.",
        options: [],
        bestOptionIndex: 0,
        rubricHint: "Include: honest status, revised date, narrowed scope/trade-off, and systemic fix.",
      },
    ],
  },
];
