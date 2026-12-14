import "./load-env";
import { createHash } from "node:crypto";
import { eq, or } from "drizzle-orm";
import {
  assignments,
  badges,
  certificates,
  classVideos,
  courses,
  db,
  missions,
  moduleItems,
  modules,
  quizzes,
  user,
} from "./index";

type ItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";
type AssignmentType = "optional_assignment" | "module_project" | "final_capstone";
type TrackKey = "shared" | "industry" | "thesis" | "bonus";
type Category = "Science" | "Business" | "Art";

interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

interface RubricCriterion {
  criterion: string;
  points: number;
}

interface SeedVideo {
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
}

interface SeedItem {
  itemType: ItemType;
  title: string;
  targetDurationMinutes?: number;
  topicBullets?: string[];
  learningInsights?: LearningInsights;
  instructionMarkdown?: string;
  pluginData?: unknown;
  videos?: SeedVideo[];
  assignment?: {
    type: AssignmentType;
    prompt: string;
    rubric: RubricCriterion[];
  };
}

interface SeedModule {
  title: string;
  mission: string;
  isCareerPrep?: boolean;
  learningObjectives: string[];
  items: SeedItem[];
}

interface SeedMission {
  title: string;
  trackKey: TrackKey;
  isBonusReward?: boolean;
}

interface SeedCourse {
  code: string;
  slug: string;
  category: Category;
  title: string;
  summary: string;
  language: string;
  totalHours: number;
  hasDualTrack?: boolean;
  maxPlaybackSpeed?: number;
  dripHourLocal?: number;
  enabledPlugins?: string[];
  roadmapMetadata?: Record<string, unknown>;
  missions: SeedMission[];
  modules: SeedModule[];
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DEMO_STUDENT_CODE = "PLA-2026-0412";
const DEMO_LEARNER_NAME = "Demo Learner";
const DEMO_LEARNER_EMAIL = "demo.learner@pl-academy.example";
const DEMO_TRACKING_NUMBER = "PLA-2026-DEMO-00101";
const DEMO_CAPSTONE_PROOF_URLS = [
  "https://github.com/pl-academy/pl-demo-101-capstone",
  "https://pl-academy-demo.github.io/pl-demo-101-capstone/",
];

const video = {
  sqlRelating: { title: "CS50 SQL — Relating", youtubeVideoId: "_2t18Hy9Z0Y", durationSeconds: 6100 },
  sqlWriting: { title: "CS50 SQL — Writing", youtubeVideoId: "BD08USRd2M8", durationSeconds: 6190 },
  dataLecture: { title: "Data Analytics — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  python: { title: "Python Programming — Full Course", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  pythonAlt: { title: "Python for Data Analysis — Deep Dive", youtubeVideoId: "_uQrJ0TkZlc", durationSeconds: 6240 },
  ml: { title: "Machine Learning for Everybody — Full Course", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  jsAlgorithms: { title: "JavaScript Algorithms & Data Structures", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  algorithms: { title: "MIT 6.006 Algorithms — Lecture 1", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  react: { title: "React & Modern Frontend — Full Course", youtubeVideoId: "Ke90Tje7VS0", durationSeconds: 6060 },
  design: { title: "Visual Design & Composition — Full Lecture", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 6080 },
} satisfies Record<string, SeedVideo>;

function question(id: string, prompt: string, options: string[], correctIndex: number) {
  return { id, prompt, options, correctIndex };
}

const demoQuestionBank = [
  question("q1", "Two books have the same title. Which value identifies one edition?", ["Its year", "Its primary key", "Its author"], 1),
  question("q2", "Which table models books with multiple authors?", ["A duplicate books table", "One row for every title", "A book_authors junction table"], 2),
  question("q3", "Which join includes books with no loan records?", ["Books LEFT JOIN loans", "Books INNER JOIN loans", "Loans LEFT JOIN books"], 0),
  question("q4", "Which clause filters groups after counting their books?", ["WHERE", "HAVING", "ORDER BY"], 1),
  question("q5", "A book has two matching loan rows. How many joined rows does it produce?", ["Zero", "One", "Two"], 2),
  question("q6", "Which operator combines lists and removes duplicate rows?", ["UNION", "INTERSECT", "EXCEPT"], 0),
  question("q7", "Which expression counts books only once across repeated loans?", ["COUNT(*)", "SUM(book_id)", "COUNT(DISTINCT book_id)"], 2),
  question("q8", "What does a foreign key constraint validate?", ["Column display order", "A reference to an existing key", "Uniqueness of every child row"], 1),
  question("q9", "Which operator finds readers on both lists?", ["INTERSECT", "UNION ALL", "EXCEPT"], 0),
  question("q10", "How can a query return only readers with no loans?", ["Sort loans by date", "Count all readers", "Use NOT EXISTS with a correlated subquery"], 2),
  question("q11", "How can two copies of a title have separate loan histories?", ["Use the title as the loan key", "Give each copy its own key", "Store just the most recent loan"], 0),
  question("q12", "Which query groups loans for each reader?", ["GROUP BY reader_id", "ORDER BY reader_id", "LIMIT 1"], 0),
];

function defaultMinutes(itemType: ItemType) {
  switch (itemType) {
    case "class": return 120;
    case "conceptual_session": return 60;
    case "assignment": return 30;
    case "quiz": return 15;
    case "project": return 90;
    case "capstone": return 120;
    case "mock_interview": return 30;
    default: return 10;
  }
}

function makeInsights(
  title: string,
  bullets: string[],
  practicalConnection: string,
  outcome?: string,
): LearningInsights {
  return {
    whyLearn: `${title} establishes why ${bullets.slice(0, 2).join(" and ")} matter in real professional work.`,
    practicalConnection,
    applications: bullets.slice(0, 3).map((bullet) => `${bullet} in production or applied projects`),
    outcome: outcome ?? `You can apply ${bullets[0] ?? title} in a real project and defend your trade-offs.`,
  };
}

function classItem(
  title: string,
  bullets: string[],
  lecture: SeedVideo,
  practicalConnection: string,
  outcome?: string,
): SeedItem {
  return {
    itemType: "class",
    title,
    targetDurationMinutes: 120,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection, outcome),
    videos: [lecture],
  };
}

function conceptualItem(
  title: string,
  bullets: string[],
  lecture: SeedVideo,
  practicalConnection: string,
): SeedItem {
  return {
    itemType: "conceptual_session",
    title,
    targetDurationMinutes: 60,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection),
    videos: [lecture],
  };
}

function rubric(criteria: string[]): RubricCriterion[] {
  const base = Math.floor(100 / criteria.length);
  const remainder = 100 - base * criteria.length;
  return criteria.map((criterion, index) => ({
    criterion,
    points: base + (index < remainder ? 1 : 0),
  }));
}

function assignmentItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "assignment",
    title,
    targetDurationMinutes: 30,
    instructionMarkdown: prompt,
    assignment: { type: "optional_assignment", prompt, rubric: rubric(criteria) },
  };
}

function projectItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "project",
    title,
    targetDurationMinutes: 90,
    instructionMarkdown: prompt,
    assignment: { type: "module_project", prompt, rubric: rubric(criteria) },
  };
}

function capstoneItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "capstone",
    title,
    targetDurationMinutes: 120,
    instructionMarkdown: prompt,
    assignment: { type: "final_capstone", prompt, rubric: rubric(criteria) },
  };
}

function quizItem(title: string): SeedItem {
  return { itemType: "quiz", title, targetDurationMinutes: 15 };
}

function mockItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "mock_interview", title, targetDurationMinutes: 30, instructionMarkdown };
}

function instructionItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "instruction", title, targetDurationMinutes: 10, instructionMarkdown };
}

function buildQuestionBank(moduleTitle: string, topics: string[]) {
  const pool = [...new Set(topics.filter(Boolean))];
  const fallback = [
    "Ignoring edge cases",
    "Skipping validation",
    "Hard-coding assumptions",
    "Untested changes",
    "Unclear trade-offs",
  ];
  let fillIndex = 0;
  while (pool.length < 4) {
    const option = fallback[fillIndex % fallback.length] ?? `Concept ${pool.length + 1}`;
    fillIndex += 1;
    if (!pool.includes(option)) pool.push(option);
  }

  return Array.from({ length: 12 }, (_, index) => {
    const correct = pool[index % pool.length];
    const distractors: string[] = [];
    for (let offset = 1; offset < pool.length && distractors.length < 3; offset += 1) {
      const option = pool[(index + offset) % pool.length];
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    let distractorIndex = 0;
    while (distractors.length < 3) {
      const option = fallback[distractorIndex % fallback.length];
      distractorIndex += 1;
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    const correctIndex = index % 4;
    const options = [...distractors];
    options.splice(correctIndex, 0, correct);
    return question(
      `q${index + 1}`,
      `Which concept is part of the core workflow of ${moduleTitle}?`,
      options,
      correctIndex,
    );
  });
}

const productionCourses: SeedCourse[] = [
  {
    code: "PL-DA-101",
    slug: "full-stack-data-analytics-bootcamp",
    category: "Business",
    title: "Full Stack Data Analytics Bootcamp",
    summary: "From Excel and BI dashboards to SQL, Python EDA, and a multi-tool analytics capstone.",
    language: "English",
    totalHours: 48,
    maxPlaybackSpeed: 2,
    enabledPlugins: [],
    missions: [
      { title: "Mission 01: Spreadsheet & BI Foundations", trackKey: "shared" },
      { title: "Mission 02: SQL & Data Modeling", trackKey: "shared" },
      { title: "Mission 03: Python Analytics & Capstone", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Excel & Statistical Analysis",
        mission: "Mission 01: Spreadsheet & BI Foundations",
        learningObjectives: ["Build formula-driven models", "Summarize datasets with pivot tables"],
        items: [
          classItem(
            "Class 01: Excel Formulas, Pivot Tables & Statistical Summaries",
            ["Lookup functions", "Absolute vs relative references", "Pivot tables", "Slicers", "Descriptive statistics", "Conditional aggregation", "Data validation"],
            video.dataLecture,
            "Analysts turn messy operational spreadsheets into decision-ready summaries every week.",
          ),
          classItem(
            "Class 02: Excel Data Cleaning & Scenario Modeling",
            ["Power Query basics", "Duplicate handling", "Date and text parsing", "Scenario tables", "Goal seek", "Forecast sheets"],
            video.dataLecture,
            "Clean source tables prevent silent errors before dashboards or models consume them.",
          ),
          assignmentItem(
            "Build a Sales Summary Workbook",
            "Create a cleaned sales workbook with formulas, a pivot summary, and a scenario tab. Submit a GitHub or Drive link with a short explanation of assumptions.",
            ["Clean source tables", "Formula and pivot accuracy", "Clear documentation of assumptions"],
          ),
          quizItem("Excel Analytics Checkpoint"),
        ],
      },
      {
        title: "Power BI & Tableau Dashboards",
        mission: "Mission 01: Spreadsheet & BI Foundations",
        learningObjectives: ["Model semantic layers", "Design executive-ready dashboards"],
        items: [
          classItem(
            "Class 03: Power BI Data Models & DAX Measures",
            ["Star schema modeling", "Relationships and cardinality", "DAX base measures", "Time intelligence", "Row-level security", "Performance analyzer"],
            video.dataLecture,
            "A clean semantic model lets one dashboard answer questions without fragile report-level formulas.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing Executive Dashboards",
            ["Audience questions", "Visual hierarchy", "KPI selection", "Color discipline", "Drill-through paths"],
            video.dataLecture,
            "Stakeholders trust dashboards that lead with the decision instead of every available chart.",
          ),
          assignmentItem(
            "Build an Interactive Retail Dashboard",
            "Publish a Power BI or Tableau dashboard with at least three KPIs, one slicer, and a drill-down view. Submit screenshots plus the file or share link.",
            ["KPI relevance", "Interactive filtering", "Visual clarity and layout"],
          ),
          quizItem("BI Dashboard Checkpoint"),
        ],
      },
      {
        title: "SQL & PostgreSQL Foundations",
        mission: "Mission 02: SQL & Data Modeling",
        learningObjectives: ["Write reliable analytical SQL", "Model normalized PostgreSQL schemas"],
        items: [
          classItem(
            "Class 04: SQL Joins, Aggregations & CTEs",
            ["INNER vs LEFT joins", "GROUP BY and HAVING", "Subqueries", "Common table expressions", "Set operations", "NULL semantics"],
            video.sqlRelating,
            "Most analytics questions start with joining event, customer, and product tables without double-counting.",
          ),
          classItem(
            "Class 05: PostgreSQL Window Functions & Query Performance",
            ["Window partitions", "Running totals", "Ranking functions", "Index selectivity", "EXPLAIN plans", "Query optimization"],
            video.sqlWriting,
            "Window functions and index awareness separate slow dashboard queries from production-grade SQL.",
          ),
          assignmentItem(
            "Write a Cohort Retention Query Pack",
            "Submit SQL queries that compute monthly active users, cohort retention, and a top-product ranking with window functions.",
            ["Correct joins and grain handling", "Window function usage", "Readable, reproducible SQL"],
          ),
          projectItem(
            "PostgreSQL Analytics Warehouse Project",
            "Design a small star-schema PostgreSQL warehouse with staging, fact, and dimension tables, then load sample CSV data and document the schema.",
            ["Schema normalization and grain", "Loading reproducibility", "Query documentation"],
          ),
          quizItem("SQL & PostgreSQL Checkpoint"),
        ],
      },
      {
        title: "Python EDA & Visualization",
        mission: "Mission 03: Python Analytics & Capstone",
        learningObjectives: ["Perform exploratory data analysis in Pandas", "Communicate findings with clear visuals"],
        items: [
          classItem(
            "Class 06: Python Pandas EDA Workflow",
            ["DataFrame inspection", "Missing-value analysis", "Type conversion", "GroupBy summaries", "Matplotlib and Seaborn", "Notebook storytelling"],
            video.python,
            "Python EDA validates assumptions before SQL or BI results are trusted by stakeholders.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: From Raw CSV to Validated Insight",
            ["Profiling data quality", "Hypothesis framing", "Outlier investigation", "Reproducible notebooks", "Insight-to-action mapping"],
            video.pythonAlt,
            "Analysts must distinguish a surprising chart from a validated business insight.",
          ),
          assignmentItem(
            "Complete an End-to-End EDA Notebook",
            "Analyze a public dataset in a notebook with cleaning steps, visual exploration, and a final written insight summary.",
            ["Data cleaning trail", "Visual selection", "Written insight quality"],
          ),
          quizItem("Python EDA Checkpoint"),
        ],
      },
      {
        title: "Career Prep & Final Capstone",
        mission: "Mission 03: Python Analytics & Capstone",
        isCareerPrep: true,
        learningObjectives: ["Assemble a portfolio-ready analytics capstone", "Present findings in a mock interview"],
        items: [
          instructionItem(
            "Portfolio, GitHub & ATS Resume Checklist",
            "Polish your GitHub profile, pin two analytics projects, and tailor a one-page ATS-friendly resume with measurable outcomes.",
          ),
          classItem(
            "Class 07: Communicating Insights to Stakeholders",
            ["Executive summaries", "Dashboard narratives", "Stakeholder trade-offs", "Data storytelling", "Recommendation writing", "Presentation delivery"],
            video.dataLecture,
            "Analysts who communicate decisions clearly get their work adopted faster.",
          ),
          capstoneItem(
            "Final Capstone: End-to-End Multi-Tool Analytics Project",
            "Solve a business analytics question end-to-end using Excel or a spreadsheet model, SQL in PostgreSQL, Python EDA, and a BI dashboard. Submit repository and demo links.",
            ["Question definition and data quality", "SQL and Python correctness", "Dashboard storytelling and recommendations"],
          ),
          mockItem(
            "Mock Analytics Case Interview",
            "Practice framing an ambiguous business analytics case with Professor Tou: define metrics, inspect data, explain trade-offs, and recommend actions.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-AIML-301",
    slug: "ai-machine-learning-engineering",
    category: "Science",
    title: "AI & Machine Learning Engineering",
    summary: "A dual-track program: production ML engineering for industry or research methodology and thesis defense.",
    language: "English",
    totalHours: 56,
    hasDualTrack: true,
    maxPlaybackSpeed: 2,
    enabledPlugins: [],
    missions: [
      { title: "Foundation Mission: ML Core", trackKey: "shared" },
      { title: "Track A: Industry AI Engineering", trackKey: "industry" },
      { title: "Track B: Academic Research & Thesis", trackKey: "thesis" },
      { title: "Bonus Electives: Generative AI Systems", trackKey: "bonus", isBonusReward: true },
    ],
    modules: [
      {
        title: "Python, Math & ML Foundations",
        mission: "Foundation Mission: ML Core",
        learningObjectives: ["Connect linear algebra and probability to ML objectives", "Build reproducible Python ML baselines"],
        items: [
          classItem(
            "Class 01: Linear Algebra, Probability & Optimization for ML",
            ["Vectors and matrices", "Gradients and optimization", "Probability distributions", "Conditional probability", "Loss functions", "Regularization"],
            video.ml,
            "Every model failure can be traced back to assumptions about features, loss, or optimization.",
          ),
          classItem(
            "Class 02: Python ML Pipelines with NumPy, Pandas & scikit-learn",
            ["Train-validation-test split", "Feature pipelines", "Metric selection", "Cross-validation", "Baseline models", "Reproducibility"],
            video.python,
            "A clean baseline pipeline makes later modeling experiments measurable instead of anecdotal.",
          ),
          assignmentItem(
            "Build a Reproducible ML Baseline",
            "Create a scikit-learn pipeline on a tabular dataset with a documented split strategy, baseline model, and validation metrics.",
            ["Data leakage prevention", "Reproducible pipeline", "Metric justification"],
          ),
          quizItem("ML Foundations Checkpoint"),
        ],
      },
      {
        title: "Classical Machine Learning",
        mission: "Foundation Mission: ML Core",
        learningObjectives: ["Select models by problem structure", "Diagnose underfitting and overfitting"],
        items: [
          classItem(
            "Class 03: Regression, Classification & Model Evaluation",
            ["Linear and logistic regression", "Tree ensembles", "Precision and recall", "ROC and PR curves", "Calibration", "Error analysis"],
            video.ml,
            "Teams choose metrics and thresholds based on business costs, not leaderboard defaults.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Bias-Variance, Leakage & Debugging Models",
            ["Bias-variance trade-offs", "Target leakage", "Distribution shift", "Feature importance pitfalls", "Ablation sanity checks"],
            video.ml,
            "Debugging a model starts with checking data leakage and evaluation integrity before tuning.",
          ),
          assignmentItem(
            "Train and Evaluate a Tabular ML Model",
            "Compare two classical models with cross-validation, produce an error analysis, and explain the selected metric.",
            ["Fair model comparison", "Error analysis depth", "Clear recommendation"],
          ),
          projectItem(
            "Foundation ML Benchmark Project",
            "Deliver a compact benchmark report with a reusable pipeline, baseline comparison, and failure examples.",
            ["Pipeline quality", "Benchmark rigor", "Documented failure modes"],
          ),
          quizItem("Classical ML Checkpoint"),
        ],
      },
      {
        title: "Production ML Engineering & MLOps",
        mission: "Track A: Industry AI Engineering",
        learningObjectives: ["Package models for reliable deployment", "Monitor production model behavior"],
        items: [
          classItem(
            "Class 04: Feature Stores, Training Pipelines & Model Registry",
            ["Feature pipelines", "Experiment tracking", "Model registry", "Data versioning", "Retraining triggers", "Reproducible artifacts"],
            video.ml,
            "Production ML needs versioned data, models, and evaluation evidence for every release.",
          ),
          classItem(
            "Class 05: Deploying Models with FastAPI, Docker & Monitoring",
            ["Model serving APIs", "Container packaging", "Latency budgets", "Drift monitoring", "Rollback strategy", "Logging and alerts"],
            video.pythonAlt,
            "A deployed model is a service with latency, reliability, and monitoring contracts.",
          ),
          assignmentItem(
            "Containerize and Deploy a Model API",
            "Package a trained model behind a FastAPI endpoint with Docker, health checks, and basic request logging.",
            ["Service contract", "Container reproducibility", "Health and observability"],
          ),
          quizItem("MLOps Checkpoint"),
          capstoneItem(
            "Industry Capstone: Production ML Service",
            "Ship a deployed ML service with training pipeline, model registry artifact, API, Docker image, and monitoring plan. Submit repository and live demo links.",
            ["End-to-end reproducibility", "Deployment and observability", "Documented trade-offs and risks"],
          ),
          mockItem(
            "Mock ML System Design Interview",
            "Walk through a production ML system design with Professor Tou: data ingestion, feature freshness, serving latency, monitoring, and rollback.",
          ),
        ],
      },
      {
        title: "Research Methods & Thesis Manuscript",
        mission: "Track B: Academic Research & Thesis",
        learningObjectives: ["Formulate a rigorous research question", "Write and defend a reproducible thesis manuscript"],
        items: [
          classItem(
            "Class 06: Research Problem Formulation & Literature Review",
            ["FINER criteria", "Systematic literature search", "Research gap mapping", "Citation management", "Baseline selection", "Reproducibility planning"],
            video.ml,
            "A precise research question and honest gap analysis prevent unfocused experiments.",
          ),
          classItem(
            "Class 07: Experimental Design, Ablation Studies & Reproducibility",
            ["Controlled variables", "Ablation design", "Statistical significance", "Error bars", "Artifact release", "Reproducible reporting"],
            video.python,
            "Reviewers trust claims backed by controlled baselines, ablations, and reproducible artifacts.",
          ),
          assignmentItem(
            "Write a FINER Research Proposal",
            "Submit a concise proposal with a FINER question, related work, dataset, baselines, metrics, and a reproducibility plan.",
            ["Question quality", "Literature grounding", "Feasible experimental plan"],
          ),
          quizItem("Research Methods Checkpoint"),
          capstoneItem(
            "Thesis Manuscript: Novel ML Contribution",
            "Submit a thesis manuscript with abstract, literature review, methodology, experiments, ablations, limitations, and reproducible artifact links.",
            ["Methodological rigor", "Experimental evidence and ablations", "Clarity and reproducibility"],
          ),
          mockItem(
            "Mock Thesis Defense (Viva)",
            "Defend your thesis choices with Professor Tou: research gap, methodology, baselines, threats to validity, and future work.",
          ),
        ],
      },
      {
        title: "Generative AI & Vectorless RAG Elective",
        mission: "Bonus Electives: Generative AI Systems",
        learningObjectives: ["Evaluate LLM application quality", "Design guardrails and fallback behavior"],
        items: [
          classItem(
            "Bonus Class: Retrieval, Evaluation & Guardrails for LLM Apps",
            ["Retrieval trade-offs", "Prompt and context evaluation", "Hallucination checks", "Guardrail design", "Latency and cost budgets", "Human review loops"],
            video.ml,
            "LLM products need measurable evaluation and guardrails before users trust them.",
          ),
          assignmentItem(
            "Ship a Small RAG Evaluation Harness",
            "Build a compact evaluation harness for a small retrieval-augmented app, including test questions, scoring, and failure analysis.",
            ["Evaluation coverage", "Failure analysis", "Practical guardrails"],
          ),
        ],
      },
    ],
  },
  {
    code: "PL-FSAI-201",
    slug: "next-level-full-stack-ai-engineering",
    category: "Science",
    title: "Next-Level Full-Stack & AI Engineering",
    summary: "Production TypeScript backends, databases, multi-tenancy, AI/RAG apps, deployment, and reward modules.",
    language: "English",
    totalHours: 60,
    maxPlaybackSpeed: 2.5,
    enabledPlugins: ["monaco"],
    missions: [
      { title: "Mission 01: TypeScript & Backend Engineering", trackKey: "shared" },
      { title: "Mission 02: Databases, Auth & Multi-Tenancy", trackKey: "shared" },
      { title: "Mission 03: Frontend, AI & RAG", trackKey: "shared" },
      { title: "Mission 04: Deployment & Capstone", trackKey: "shared" },
      { title: "Reward Modules: System Design, Testing & AWS", trackKey: "bonus", isBonusReward: true },
    ],
    modules: [
      {
        title: "TypeScript Architecture & Node APIs",
        mission: "Mission 01: TypeScript & Backend Engineering",
        learningObjectives: ["Design typed service boundaries", "Build resilient async Node services"],
        items: [
          classItem(
            "Class 01: TypeScript Architecture & Async Patterns",
            ["Strict TypeScript modeling", "Module boundaries", "Async concurrency", "Error handling", "Configuration validation", "Structured logging"],
            video.jsAlgorithms,
            "Typed contracts and predictable async handling prevent production regressions.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing Typed Service Boundaries",
            ["Domain boundaries", "Input validation", "Error shapes", "Dependency direction", "Test seams"],
            video.jsAlgorithms,
            "Clear service boundaries let features evolve without breaking every caller.",
          ),
          assignmentItem(
            "Mission-End Assignment: Build a Typed REST API",
            "Deliver a small typed REST API with validation, consistent errors, and tests for success and failure paths.",
            ["Type safety", "Validation and errors", "Test coverage"],
          ),
          quizItem("TypeScript Backend Checkpoint"),
        ],
      },
      {
        title: "Express APIs, Validation & Error Contracts",
        mission: "Mission 01: TypeScript & Backend Engineering",
        learningObjectives: ["Design predictable HTTP contracts", "Handle validation and failure modes"],
        items: [
          classItem(
            "Class 02: Express APIs, Validation & Error Contracts",
            ["Routing structure", "Middleware ordering", "Schema validation", "Error envelopes", "Rate limiting", "Pagination design"],
            video.jsAlgorithms,
            "Consistent API contracts reduce client complexity and make failures debuggable.",
          ),
          assignmentItem(
            "Mission-End Assignment: Harden a Public API",
            "Add validation, rate limiting, structured errors, and pagination to an existing Express API endpoint set.",
            ["Contract consistency", "Abuse protection", "Failure-path tests"],
          ),
          quizItem("API Design Checkpoint"),
        ],
      },
      {
        title: "PostgreSQL & Drizzle Data Layer",
        mission: "Mission 02: Databases, Auth & Multi-Tenancy",
        learningObjectives: ["Model relational schemas", "Tune queries and transactions"],
        items: [
          classItem(
            "Class 03: Relational Modeling & Drizzle Migrations",
            ["Normalization", "Foreign keys and constraints", "Drizzle schema", "Migrations", "Seed strategy", "Transactions"],
            video.sqlRelating,
            "Correct constraints and migrations protect data integrity as schemas evolve.",
          ),
          classItem(
            "Class 04: Transactions, Indexes & Query Tuning",
            ["Isolation levels", "Locking basics", "Composite indexes", "EXPLAIN plans", "N+1 detection", "Connection pooling"],
            video.sqlWriting,
            "Query and transaction design determine whether a SaaS stays fast under load.",
          ),
          projectItem(
            "Multi-Tenant SaaS Data Layer",
            "Design a tenant-isolated PostgreSQL schema with migrations, query helpers, and transactional workflows.",
            ["Tenant isolation", "Schema correctness", "Query performance notes"],
          ),
          quizItem("Data Layer Checkpoint"),
        ],
      },
      {
        title: "Auth, Sessions & Multi-Tenancy",
        mission: "Mission 02: Databases, Auth & Multi-Tenancy",
        learningObjectives: ["Implement OAuth sessions safely", "Enforce tenant isolation"],
        items: [
          classItem(
            "Class 05: Sessions, OAuth & Tenant Isolation",
            ["OAuth flows", "Session cookies", "Role checks", "Tenant scoping", "CSRF and origin checks", "Audit logging"],
            video.jsAlgorithms,
            "Auth bugs become authorization bugs unless tenant and role checks live at the boundary.",
          ),
          assignmentItem(
            "Mission-End Assignment: Add Multi-Tenant Auth",
            "Implement OAuth login, role-gated routes, and tenant-scoped queries with tests proving isolation.",
            ["Auth flow correctness", "Authorization checks", "Isolation tests"],
          ),
          quizItem("Auth & Tenancy Checkpoint"),
        ],
      },
      {
        title: "Next.js, Streaming UI & AI Integration",
        mission: "Mission 03: Frontend, AI & RAG",
        learningObjectives: ["Build streaming AI interfaces", "Design RAG and tool-calling pipelines"],
        items: [
          classItem(
            "Class 06: Next.js App Router & Streaming UI",
            ["Server components", "Route handlers", "Streaming responses", "Optimistic UI", "Cache invalidation", "Accessibility"],
            video.react,
            "Streaming interfaces make AI features feel responsive while preserving clear server boundaries.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing RAG Pipelines & Tool Calling",
            ["Chunking strategies", "Retrieval evaluation", "Tool schemas", "Failover routing", "Prompt injection defenses"],
            video.ml,
            "Reliable AI apps combine grounded retrieval, bounded tools, and explicit evaluation.",
          ),
          classItem(
            "Class 07: AI SDK Integration with BYOK Failover",
            ["Provider routing", "Client-only BYOK headers", "Structured output validation", "Token budgets", "Streaming fallbacks", "Auditability"],
            video.ml,
            "Multi-provider failover keeps AI features available without storing user keys server-side.",
          ),
          assignmentItem(
            "Mission-End Assignment: Ship an AI RAG Feature",
            "Build a grounded RAG endpoint with source citations, validation, and client-side BYOK support.",
            ["Retrieval grounding", "Validation and safety", "Client-only key handling"],
          ),
          quizItem("AI RAG Checkpoint"),
        ],
      },
      {
        title: "Deployment, CI/CD & Capstone",
        mission: "Mission 04: Deployment & Capstone",
        isCareerPrep: true,
        learningObjectives: ["Deploy a multi-tenant AI SaaS", "Operate with observability and rollback"],
        items: [
          classItem(
            "Class 08: Docker, NGINX, CI/CD & Observability",
            ["Container builds", "Reverse proxy routing", "CI pipelines", "Health checks", "Metrics and logs", "Rollback plans"],
            video.jsAlgorithms,
            "Deployment automation and observability turn a demo into an operable product.",
          ),
          capstoneItem(
            "Deployed Multi-Tenant AI SaaS Capstone",
            "Deploy a multi-tenant AI SaaS with auth, database, RAG feature, CI/CD, and observability. Submit repository, live demo, and architecture notes.",
            ["End-to-end functionality", "Security and tenant isolation", "Deployment and operational readiness"],
          ),
          mockItem(
            "Mock Full-Stack + AI Interview",
            "Defend architecture, data modeling, auth boundaries, AI failover, and deployment choices with Professor Tou.",
          ),
        ],
      },
      {
        title: "System Design & Testing Elective",
        mission: "Reward Modules: System Design, Testing & AWS",
        learningObjectives: ["Design scalable AI products", "Build meaningful test suites"],
        items: [
          classItem(
            "Bonus Class: System Design for AI Products",
            ["Capacity estimation", "Queues and workers", "Caching layers", "Multi-region trade-offs", "Cost controls", "Failure isolation"],
            video.jsAlgorithms,
            "System design interviews reward explicit trade-offs and failure-mode thinking.",
          ),
          classItem(
            "Bonus Class: Testing Strategy & Quality Gates",
            ["Unit vs integration tests", "Contract tests", "Fixtures and factories", "Flaky test control", "CI quality gates", "Coverage limits"],
            video.jsAlgorithms,
            "A focused test pyramid catches regressions without slowing product delivery.",
          ),
          assignmentItem(
            "Bonus Assignment: Add Quality Gates",
            "Add unit, integration, and contract tests to a service with CI checks that block regressions.",
            ["Test pyramid balance", "Fixture reliability", "CI enforcement"],
          ),
        ],
      },
    ],
  },
  {
    code: "PL-DSA-101",
    slug: "data-structures-algorithms-mastery",
    category: "Science",
    title: "Data Structures & Algorithms Mastery",
    summary: "Pattern-driven DSA mastery with visualizations, LeetCode practice, and mock coding interviews.",
    language: "English",
    totalHours: 36,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["dsa_visualizer", "leetcode"],
    missions: [
      { title: "Mission 01: Linear Structures & Patterns", trackKey: "shared" },
      { title: "Mission 02: Trees, Graphs & Recursion", trackKey: "shared" },
      { title: "Mission 03: Dynamic Programming & Interview Week", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Arrays, Strings & Sliding Windows",
        mission: "Mission 01: Linear Structures & Patterns",
        learningObjectives: ["Apply two-pointer and window patterns", "Analyze time and space complexity"],
        items: [
          classItem(
            "Class 01: Arrays, Two Pointers & Sliding Windows",
            ["Complexity analysis", "Two pointers", "Variable sliding window", "Fixed sliding window", "Prefix sums", "In-place transformations"],
            video.algorithms,
            "Most interview array problems reduce to a pointer invariant or a window boundary.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Visualizing Complexity Trade-offs",
            ["Amortized analysis", "Space-time trade-offs", "Hash map invariants", "Edge-case enumeration", "Pattern recognition"],
            video.algorithms,
            "Visualizing state transitions makes off-by-one bugs and hidden quadratic loops obvious.",
          ),
          assignmentItem(
            "LeetCode Array Patterns Pack",
            "Solve eight LeetCode array and sliding-window problems using the DSA Visualizer to trace invariants. Submit solution links and complexity notes.",
            ["Pattern selection", "Complexity accuracy", "Edge-case coverage"],
          ),
          quizItem("Arrays & Windows Checkpoint"),
        ],
      },
      {
        title: "Stacks, Queues & Linked Structures",
        mission: "Mission 01: Linear Structures & Patterns",
        learningObjectives: ["Use stacks and monotonic structures", "Manipulate linked lists safely"],
        items: [
          classItem(
            "Class 02: Stacks, Queues & Monotonic Patterns",
            ["Stack invariants", "Queue and deque", "Monotonic stack", "Next greater element", "Bracket matching", "Sliding-window maximum"],
            video.jsAlgorithms,
            "Monotonic stacks replace nested scans with a single linear pass.",
          ),
          classItem(
            "Class 03: Linked Lists & In-Place Reversal",
            ["Singly and doubly linked lists", "Dummy heads", "Fast and slow pointers", "Reversal", "Cycle detection", "Merge patterns"],
            video.jsAlgorithms,
            "Pointer manipulation discipline prevents lost nodes and subtle cycles.",
          ),
          assignmentItem(
            "Stacks & Linked Lists Practice Set",
            "Complete six stack, queue, and linked-list problems and write a short invariant explanation for each.",
            ["Correct pointer updates", "Invariant clarity", "Complexity analysis"],
          ),
          quizItem("Linear Structures Checkpoint"),
        ],
      },
      {
        title: "Trees & Graphs",
        mission: "Mission 02: Trees, Graphs & Recursion",
        learningObjectives: ["Traverse trees and graphs", "Build recursion trees and BFS/DFS solutions"],
        items: [
          classItem(
            "Class 04: Binary Trees, BSTs & Traversals",
            ["Preorder, inorder, postorder", "Level order BFS", "BST invariants", "Lowest common ancestor", "Diameter", "Serialization"],
            video.algorithms,
            "Tree problems become simple once you choose the right traversal and return value.",
          ),
          classItem(
            "Class 05: Graph BFS, DFS & Topological Sort",
            ["Adjacency lists", "Connected components", "Cycle detection", "Topological sort", "Shortest path in unweighted graphs", "Union-find basics"],
            video.algorithms,
            "Graph modeling turns scheduling, dependency, and grid problems into standard traversals.",
          ),
          projectItem(
            "Graph Pathfinding Toolkit",
            "Implement BFS, DFS, and topological sort with tests, then visualize one pathfinding case with the DSA Visualizer.",
            ["Graph representation", "Algorithm correctness", "Explanation and visualization"],
          ),
          assignmentItem(
            "Trees & Graphs Practice Set",
            "Solve eight tree and graph problems and document the traversal or state invariant used.",
            ["Traversal choice", "Recursion correctness", "Complexity notes"],
          ),
          quizItem("Trees & Graphs Checkpoint"),
        ],
      },
      {
        title: "Dynamic Programming & Interview Week",
        mission: "Mission 03: Dynamic Programming & Interview Week",
        isCareerPrep: true,
        learningObjectives: ["Formulate DP states and transitions", "Perform under interview constraints"],
        items: [
          classItem(
            "Class 06: Dynamic Programming Patterns",
            ["Memoization vs tabulation", "1D DP", "Grid DP", "Knapsack patterns", "Subsequence DP", "State design"],
            video.algorithms,
            "DP clarity comes from naming the state and transition before writing code.",
          ),
          classItem(
            "Class 07: Greedy, Backtracking & Interview Synthesis",
            ["Greedy exchange arguments", "Backtracking templates", "Pruning", "Communication under pressure", "Testing edge cases", "Interview debrief"],
            video.jsAlgorithms,
            "Interviewers evaluate problem framing and communication as much as the final code.",
          ),
          assignmentItem(
            "DP & Backtracking Practice Set",
            "Complete six DP and backtracking problems with state recurrence notes and edge-case tests.",
            ["State definition", "Transition correctness", "Complexity bounds"],
          ),
          quizItem("DP & Interview Checkpoint"),
          capstoneItem(
            "Final Capstone: DSA Interview Portfolio",
            "Assemble a portfolio of 20 solved problems grouped by pattern, with complexity notes, visual traces, and a mock interview reflection.",
            ["Pattern coverage", "Explanation quality", "Verified complexity and edge cases"],
          ),
          mockItem(
            "Mock Coding Interview with Professor Tou",
            "Solve an unseen problem aloud with Professor Tou: clarify constraints, propose a brute force, optimize, code, and test.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-ART-102",
    slug: "visual-composition-architectural-design",
    category: "Art",
    title: "Visual Composition & Architectural Design",
    summary: "Swiss grid systems, Islamic geometric tessellations, typography, and a studio capstone identity system.",
    language: "English",
    totalHours: 32,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["excalidraw"],
    missions: [
      { title: "Mission 01: Grid Systems & Typographic Order", trackKey: "shared" },
      { title: "Mission 02: Geometry, Tessellation & Spatial Composition", trackKey: "shared" },
      { title: "Mission 03: Capstone Studio", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Swiss Grids & Visual Hierarchy",
        mission: "Mission 01: Grid Systems & Typographic Order",
        learningObjectives: ["Compose with modular grids", "Build clear typographic hierarchy"],
        items: [
          classItem(
            "Class 01: Swiss Grid Systems & Modular Layouts",
            ["Column grids", "Baseline grids", "Margins and gutters", "Typographic hierarchy", "Alignment discipline", "Negative space"],
            video.design,
            "A disciplined grid makes complex layouts feel calm, legible, and intentional.",
          ),
          assignmentItem(
            "Rebuild a Poster on a 12-Column Grid",
            "Recreate an existing poster using a 12-column grid, then annotate every alignment decision.",
            ["Grid adherence", "Hierarchy clarity", "Annotation quality"],
          ),
          quizItem("Grid Systems Checkpoint"),
        ],
      },
      {
        title: "Islamic Geometric Tessellations",
        mission: "Mission 02: Geometry, Tessellation & Spatial Composition",
        learningObjectives: ["Construct girih patterns", "Design reusable tessellation systems"],
        items: [
          classItem(
            "Class 02: Islamic Geometric Patterns & Girih Construction",
            ["Compass and straightedge construction", "Eight-point stars", "Girih modular tiles", "Tessellation rhythm", "Scale and repetition", "Watermark restraint"],
            video.design,
            "Geometric tessellations teach modular design systems that scale from print to architecture.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: From Compass Construction to Digital Tessellation",
            ["Symmetry groups", "Tile adjacencies", "Vector construction", "Pattern density control", "Cultural context"],
            video.design,
            "Respecting geometric construction rules keeps digital patterns authentic and repeatable.",
          ),
          assignmentItem(
            "Design a Repeatable Girih Pattern",
            "Create a seamless girih-inspired pattern tile in vector software with construction lines and a color study.",
            ["Geometric accuracy", "Seamless repetition", "Color and contrast study"],
          ),
          quizItem("Geometric Patterns Checkpoint"),
        ],
      },
      {
        title: "Color, Typography & Architectural Drawing",
        mission: "Mission 02: Geometry, Tessellation & Spatial Composition",
        learningObjectives: ["Build color systems and editorial typography", "Communicate architectural space"],
        items: [
          classItem(
            "Class 03: Color Systems, Typography & Spatial Drawing",
            ["Color harmony", "Contrast and accessibility", "Editorial typography", "Orthographic drawing", "Perspective basics", "Material and light cues"],
            video.design,
            "Architectural presentations combine spatial clarity with restrained color and typography.",
          ),
          assignmentItem(
            "Compose an Architectural Presentation Board",
            "Create a presentation board that combines an orthographic drawing, a perspective sketch, and a typographic grid.",
            ["Spatial legibility", "Grid and typography", "Color and material coherence"],
          ),
          quizItem("Architectural Composition Checkpoint"),
        ],
      },
      {
        title: "Capstone Studio",
        mission: "Mission 03: Capstone Studio",
        isCareerPrep: true,
        learningObjectives: ["Synthesize a cohesive identity and pattern system", "Present a portfolio critique"],
        items: [
          capstoneItem(
            "Final Capstone: Architectural Identity & Pattern System",
            "Create a complete visual identity and architectural presentation system combining a Swiss grid, an original geometric tessellation, typography, and three application boards.",
            ["Concept and cohesion", "Geometric and grid craft", "Presentation and critique readiness"],
          ),
          mockItem(
            "Portfolio Critique with Professor Tou",
            "Present your capstone process and defend composition, geometry, typography, and accessibility choices in a live critique.",
          ),
        ],
      },
    ],
  },
];

async function seedDemo(tx: Tx) {
  const course = {
    code: "PL-DEMO-101",
    slug: "pl-demo-101",
    title: "Relational Data for a Lending Library",
    summary: "Join a library catalog to its loan history and build a reproducible circulation report.",
    category: "Science" as const,
    language: "English",
    totalHours: 5,
    isPublished: true,
  } satisfies typeof courses.$inferInsert;
  // Upsert by code so an existing course-only seed keeps its enrollments and ID.
  const [demo] = await tx.insert(courses).values(course)
    .onConflictDoUpdate({ target: courses.code, set: course }).returning({ id: courses.id });
  const mission = { courseId: demo.id, orderIndex: 1, title: "Build a library circulation report" };
  const [stage] = await tx.insert(missions).values(mission)
    .onConflictDoUpdate({ target: [missions.courseId, missions.trackKey, missions.orderIndex], set: mission })
    .returning({ id: missions.id });

  async function putModule(orderIndex: number, title: string, learningObjectives: string[]) {
    const values = { courseId: demo.id, missionId: stage.id, orderIndex, title, learningObjectives };
    const [row] = await tx.insert(modules).values(values)
      .onConflictDoUpdate({ target: [modules.courseId, modules.orderIndex], set: values })
      .returning({ id: modules.id });
    return row.id;
  }
  async function putItem(values: typeof moduleItems.$inferInsert) {
    const [row] = await tx.insert(moduleItems).values(values)
      .onConflictDoUpdate({ target: [moduleItems.moduleId, moduleItems.orderIndex], set: values })
      .returning({ id: moduleItems.id });
    return row.id;
  }

  const reading = await putModule(1, "Read relational data", ["Trace keys across tables", "Aggregate loan histories"]);
  const relating = await putItem({
    moduleId: reading, orderIndex: 1, itemType: "class", title: "Relate books, readers and loans",
    targetDurationMinutes: 120,
    topicBullets: ["Entity relationships", "Primary keys", "Foreign keys", "Nested queries", "Outer joins", "Set operations", "Grouped counts"],
    learningInsights: {
      whyLearn: "Joining on a title can silently double-count books that share a name.",
      practicalConnection: "A lending library needs to distinguish a title from each circulating copy.",
      applications: ["Circulation reports", "Inventory reconciliation", "Readership analysis"],
      outcome: "Join catalog and loan records without losing unborrowed books.",
    },
  });
  const gate = await putItem({
    moduleId: reading, orderIndex: 2, itemType: "quiz", title: "Relational query checkpoint", targetDurationMinutes: 15,
  });
  const quiz = { moduleItemId: gate, questionBank: demoQuestionBank, passThreshold: 90 };
  await tx.insert(quizzes).values(quiz).onConflictDoUpdate({ target: quizzes.moduleItemId, set: quiz });

  const writing = await putModule(2, "Maintain the catalog", ["Update related records safely", "Reproduce a circulation report"]);
  const maintaining = await putItem({
    moduleId: writing, orderIndex: 1, itemType: "class", title: "Maintain a changing library catalog",
    targetDurationMinutes: 120,
    topicBullets: ["INSERT statements", "CSV import", "Foreign-key constraints", "Targeted updates", "Deletes", "Soft deletion", "Triggers"],
    learningInsights: {
      whyLearn: "Deleting a catalog record can orphan a loan and erase the evidence behind a report.",
      practicalConnection: "A library retires damaged copies while retaining their circulation histories.",
      applications: ["Catalog imports", "Audit logs", "Record retirement"],
      outcome: "Load new records and update a catalog while preserving its history.",
    },
  });

  // CS50 SQL (Carter Zenke), single-lecture assembly. Keep any later admin video replacements.
  await tx.insert(classVideos).values([
    { moduleItemId: relating, orderIndex: 1, title: "CS50 SQL — Relating", youtubeVideoId: "_2t18Hy9Z0Y", durationSeconds: 6100 },
    { moduleItemId: maintaining, orderIndex: 1, title: "CS50 SQL — Writing", youtubeVideoId: "BD08USRd2M8", durationSeconds: 6190 },
  ]).onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });

  const practice = await putItem({
    moduleId: writing, orderIndex: 2, itemType: "assignment", title: "Track a returned book", targetDurationMinutes: 25,
  });
  const capstone = await putItem({
    moduleId: writing, orderIndex: 3, itemType: "capstone", title: "Publish a library circulation report", targetDurationMinutes: 60,
  });
  await tx.insert(assignments).values([
    {
      moduleItemId: practice, courseId: demo.id, type: "optional_assignment",
      prompt: "Create sample books and loans tables, record a return, and submit the SQL and before/after query results.",
      rubric: [{ criterion: "Valid sample records", points: 30 }, { criterion: "Targeted update", points: 40 }, { criterion: "Verifiable results", points: 30 }],
    },
    {
      moduleItemId: capstone, courseId: demo.id, type: "final_capstone",
      prompt: "Submit a repository or written SQL script that recreates a catalog, loads loan records, and reports totals for every book, including books never borrowed.",
      rubric: [{ criterion: "Reproducible setup", points: 30 }, { criterion: "Correct circulation totals", points: 50 }, { criterion: "Documented edge cases", points: 20 }],
    },
  ]).onConflictDoNothing({ target: assignments.moduleItemId });

  return demo.id;
}

async function seedDemoLearnerAndCertificate(tx: Tx, courseId: string) {
  const [existingUser] = await tx.select({ id: user.id }).from(user)
    .where(or(
      eq(user.studentCode, DEMO_STUDENT_CODE),
      eq(user.email, DEMO_LEARNER_EMAIL),
    ))
    .limit(1);

  const [demoUser] = existingUser
    ? await tx.update(user).set({
        studentCode: DEMO_STUDENT_CODE,
        name: DEMO_LEARNER_NAME,
        email: DEMO_LEARNER_EMAIL,
        emailVerified: true,
        role: "learner",
        updatedAt: new Date(),
      }).where(eq(user.id, existingUser.id)).returning({ id: user.id })
    : await tx.insert(user).values({
        studentCode: DEMO_STUDENT_CODE,
        name: DEMO_LEARNER_NAME,
        email: DEMO_LEARNER_EMAIL,
        emailVerified: true,
        role: "learner",
      }).returning({ id: user.id });
  if (!demoUser) throw new Error("Could not seed the demo learner.");

  const [demoCourse] = await tx.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    summary: courses.summary,
    totalHours: courses.totalHours,
  }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!demoCourse) throw new Error("Could not find the demo course for certificate seeding.");

  const startDate = "2026-12-01";
  const finishedDate = "2026-12-10";
  const issuedAt = new Date("2026-12-10T12:00:00.000Z");
  const awardedAt = new Date("2026-12-10T12:05:00.000Z");
  const quizAvgPercent = 95;
  const onTimeRatePercent = 100;
  const sha256Hash = createHash("sha256").update(JSON.stringify({
    tracking_number: DEMO_TRACKING_NUMBER,
    user_id: demoUser.id,
    course_id: demoCourse.id,
    course_code: demoCourse.code,
    start_date: startDate,
    finished_date: finishedDate,
    quiz_avg_percent: quizAvgPercent,
    on_time_rate_percent: onTimeRatePercent,
  })).digest("hex");

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL
    || process.env.BETTER_AUTH_URL
    || "http://localhost:3000").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}`;
  const openBadgeJson = {
    "@context": [
      "https://www.w3.org/ns/credentials/v2",
      "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
    ],
    id: `${baseUrl}/api/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}/badge.json`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    name: demoCourse.title,
    description: demoCourse.summary,
    validFrom: issuedAt.toISOString(),
    issuer: {
      id: `${baseUrl}/`,
      type: ["Profile"],
      name: "PL Academy",
      url: baseUrl,
    },
    credentialSubject: {
      id: verifyUrl,
      type: ["AchievementSubject"],
      name: DEMO_LEARNER_NAME,
      identifier: [{
        type: "IdentityObject",
        identityHash: sha256Hash,
        identityType: "sha256Hash",
        hashed: true,
      }],
      achievement: {
        id: `${verifyUrl}#achievement`,
        type: ["Achievement"],
        name: demoCourse.title,
        description: demoCourse.summary,
        criteria: {
          narrative: "Completed all required modules, passed every module quiz at 90% or above, and completed the final capstone project.",
        },
        creator: {
          id: `${baseUrl}/`,
          type: ["Profile"],
          name: "PL Academy",
        },
      },
    },
  };

  const certificateValues = {
    trackingNumber: DEMO_TRACKING_NUMBER,
    userId: demoUser.id,
    courseId: demoCourse.id,
    courseCode: demoCourse.code,
    selectedTrack: null,
    totalHours: demoCourse.totalHours,
    startDate,
    finishedDate,
    quizAvgPercent,
    onTimeRatePercent,
    sha256Hash,
    openBadgeJson,
    capstoneProofUrls: DEMO_CAPSTONE_PROOF_URLS,
    issuedAt,
  };
  await tx.insert(certificates).values(certificateValues).onConflictDoUpdate({
    target: certificates.trackingNumber,
    set: {
      userId: certificateValues.userId,
      courseId: certificateValues.courseId,
      courseCode: certificateValues.courseCode,
      selectedTrack: certificateValues.selectedTrack,
      totalHours: certificateValues.totalHours,
      startDate: certificateValues.startDate,
      finishedDate: certificateValues.finishedDate,
      quizAvgPercent: certificateValues.quizAvgPercent,
      onTimeRatePercent: certificateValues.onTimeRatePercent,
      sha256Hash: certificateValues.sha256Hash,
      openBadgeJson: certificateValues.openBadgeJson,
      capstoneProofUrls: certificateValues.capstoneProofUrls,
      issuedAt: certificateValues.issuedAt,
    },
  });

  const [admin] = await tx.select({ id: user.id }).from(user)
    .where(eq(user.role, "admin"))
    .limit(1);
  const awardedByAdminId = admin?.id ?? demoUser.id;
  await tx.insert(badges).values({
    userId: demoUser.id,
    courseId: demoCourse.id,
    badgeType: "hands_on_experience",
    awardedByAdminId,
    awardedAt,
  }).onConflictDoUpdate({
    target: [badges.userId, badges.courseId, badges.badgeType],
    set: { awardedByAdminId, awardedAt },
  });
}

async function seedProductionCourse(tx: Tx, course: SeedCourse) {
  const courseValues = {
    code: course.code,
    slug: course.slug,
    category: course.category,
    title: course.title,
    summary: course.summary,
    language: course.language,
    totalHours: course.totalHours,
    hasDualTrack: course.hasDualTrack ?? false,
    maxPlaybackSpeed: course.maxPlaybackSpeed ?? 2,
    dripHourLocal: course.dripHourLocal ?? 21,
    enabledPlugins: course.enabledPlugins ?? [],
    roadmapMetadata: course.roadmapMetadata ?? {},
    isPublished: true,
  } satisfies typeof courses.$inferInsert;

  const [dbCourse] = await tx.insert(courses).values(courseValues)
    .onConflictDoUpdate({ target: courses.code, set: courseValues })
    .returning({ id: courses.id });
  if (!dbCourse) throw new Error(`Could not seed course ${course.code}.`);

  const missionIdByTitle = new Map<string, string>();
  for (let index = 0; index < course.missions.length; index += 1) {
    const mission = course.missions[index];
    const missionValues = {
      courseId: dbCourse.id,
      orderIndex: index + 1,
      title: mission.title,
      trackKey: mission.trackKey,
      isBonusReward: mission.isBonusReward ?? false,
    };
    const [missionRow] = await tx.insert(missions).values(missionValues)
      .onConflictDoUpdate({
        target: [missions.courseId, missions.trackKey, missions.orderIndex],
        set: { title: mission.title, isBonusReward: mission.isBonusReward ?? false },
      })
      .returning({ id: missions.id });
    missionIdByTitle.set(mission.title, missionRow.id);
  }

  for (let moduleIndex = 0; moduleIndex < course.modules.length; moduleIndex += 1) {
    const mod = course.modules[moduleIndex];
    const missionId = missionIdByTitle.get(mod.mission);
    if (!missionId) throw new Error(`Unknown mission "${mod.mission}" in ${course.code}.`);
    const moduleValues = {
      courseId: dbCourse.id,
      missionId,
      orderIndex: moduleIndex + 1,
      title: mod.title,
      isCareerPrep: mod.isCareerPrep ?? false,
      learningObjectives: mod.learningObjectives,
    };
    const [moduleRow] = await tx.insert(modules).values(moduleValues)
      .onConflictDoUpdate({
        target: [modules.courseId, modules.orderIndex],
        set: {
          missionId,
          title: mod.title,
          isCareerPrep: mod.isCareerPrep ?? false,
          learningObjectives: mod.learningObjectives,
        },
      })
      .returning({ id: modules.id });

    const moduleTopics = mod.items.flatMap((item) => item.topicBullets ?? []);

    for (let itemIndex = 0; itemIndex < mod.items.length; itemIndex += 1) {
      const item = mod.items[itemIndex];
      const itemValues = {
        moduleId: moduleRow.id,
        orderIndex: itemIndex + 1,
        itemType: item.itemType,
        title: item.title,
        targetDurationMinutes: item.targetDurationMinutes ?? defaultMinutes(item.itemType),
        topicBullets: item.topicBullets ?? [],
        learningInsights: item.learningInsights ?? null,
        instructionMarkdown: item.instructionMarkdown ?? null,
        pluginData: item.pluginData ?? null,
      };
      const [itemRow] = await tx.insert(moduleItems).values(itemValues)
        .onConflictDoUpdate({
          target: [moduleItems.moduleId, moduleItems.orderIndex],
          set: {
            itemType: item.itemType,
            title: item.title,
            targetDurationMinutes: itemValues.targetDurationMinutes,
            topicBullets: itemValues.topicBullets,
            learningInsights: itemValues.learningInsights,
            instructionMarkdown: itemValues.instructionMarkdown,
            pluginData: itemValues.pluginData,
          },
        })
        .returning({ id: moduleItems.id });

      if (item.itemType === "class" || item.itemType === "conceptual_session") {
        const videos = item.videos ?? [];
        if (videos.length) {
          await tx.insert(classVideos).values(videos.map((seedVideo, videoIndex) => ({
            moduleItemId: itemRow.id,
            orderIndex: videoIndex + 1,
            title: seedVideo.title,
            youtubeVideoId: seedVideo.youtubeVideoId,
            durationSeconds: seedVideo.durationSeconds,
          }))).onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });
        }
      }

      if (item.itemType === "quiz") {
        const quizValues = {
          moduleItemId: itemRow.id,
          questionBank: buildQuestionBank(mod.title, moduleTopics),
          passThreshold: 90,
        };
        await tx.insert(quizzes).values(quizValues)
          .onConflictDoUpdate({
            target: quizzes.moduleItemId,
            set: { questionBank: quizValues.questionBank, passThreshold: quizValues.passThreshold },
          });
      }

      if (item.assignment) {
        const assignmentValues = {
          moduleItemId: itemRow.id,
          courseId: dbCourse.id,
          type: item.assignment.type,
          prompt: item.assignment.prompt,
          rubric: item.assignment.rubric,
        };
        await tx.insert(assignments).values(assignmentValues)
          .onConflictDoUpdate({
            target: assignments.moduleItemId,
            set: {
              courseId: dbCourse.id,
              type: assignmentValues.type,
              prompt: assignmentValues.prompt,
              rubric: assignmentValues.rubric,
            },
          });
      }
    }
  }
}

async function seed() {
  await db.transaction(async (tx) => {
    const demoCourseId = await seedDemo(tx);
    await seedDemoLearnerAndCertificate(tx, demoCourseId);
    for (const course of productionCourses) {
      await seedProductionCourse(tx, course);
    }
  });
  console.log(
    `Seeded PL-DEMO-101, demo learner ${DEMO_STUDENT_CODE}, certificate ${DEMO_TRACKING_NUMBER}, ` +
    `and ${productionCourses.length} production courses (${productionCourses.map((course) => course.code).join(", ")}).`,
  );
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$client.end());
