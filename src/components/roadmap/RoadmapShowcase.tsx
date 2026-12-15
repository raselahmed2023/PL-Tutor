import { interleaveCurriculumItems } from "@/lib/curriculum";
import type { PublicRoadmap } from "./types";
import styles from "./roadmap.module.css";

type Accent = "sky" | "emerald" | "rose" | "amber" | "violet" | "cyan";

interface ModuleMeta {
  accent: Accent;
  chip: string;
}

interface FacultyShowcase {
  moduleLabel: string;
  accent: Accent;
  name: string;
  role?: string;
  focus: string;
}

interface ShowcaseConfig {
  roadmapHeading: string;
  roadmapEyebrow?: string;
  stageLabel?: string;
  unitLabel?: string;
  classLabel?: string;
  badgeFromTitle?: boolean;
  stripModulePrefix?: boolean;
  groupByMission?: boolean;
  showNonClassItems?: boolean;
  classesValue: string;
  portfolioValue: string;
  portfolioIntro: string;
  portfolioItems: string[];
  assessmentsValue: string;
  assessmentsText: string;
  certificateValue: string;
  trackingNumber: string;
  includesMockInterview: boolean;
  mockInterviewLabel?: string;
  faculty: FacultyShowcase[];
  moduleMeta: ModuleMeta[];
}

const financeShowcase: ShowcaseConfig = {
  roadmapHeading: "3-Module, 12-Class Roadmap",
  classesValue: "12",
  portfolioValue: "6 pieces",
  portfolioIntro: "Graded finance models showcased on",
  portfolioItems: [
    "DSE Statement Mapper",
    "Integrated 3-Statement Model",
    "DCF & BD WACC Model",
    "DSE Comps & Football Field Deck",
    "FP&A Variance & Capex Pack",
    "Final Annual Budget Capstone",
  ],
  assessmentsValue: "5",
  assessmentsText:
    "Weighted, anti-cheat 90% pass-gate Module Quizzes & Admin-reviewed financial model audits mirroring real analyst tasks.",
  certificateValue: "+ Badge",
  trackingNumber: "PLA-YYYY-FIN-XXXXX",
  includesMockInterview: false,
  faculty: [
    {
      moduleLabel: "Module 1 · Classes 1–4: Foundations",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Corporate Finance & Excel Faculty",
      focus: "Banks, NBFIs, 3-Statement Modelling",
    },
    {
      moduleLabel: "Module 2 · Classes 5–8: Valuation",
      accent: "emerald",
      name: "Professor YT & DSE Valuation Case Labs",
      focus: "DCF, Bangladesh WACC, Football Field & Market Multiples",
    },
    {
      moduleLabel: "Module 3 · Classes 9–12: FP&A",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand Finance Mentor & Mock Interviewer",
      focus: "Variance Analysis, Capex Feasibility & Annual Budget Capstone",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Professor YT & DSE Case Labs" },
    { accent: "rose", chip: "Professor Tou" },
  ],
};

const n8nShowcase: ShowcaseConfig = {
  roadmapHeading: "6-Module, 24-Class Roadmap",
  classesValue: "24 Classes",
  portfolioValue: "5 Projects",
  portfolioIntro: "Production AI automation projects showcased on",
  portfolioItems: [
    "Project 01: Research & Task Automation System",
    "Project 02: Personal Assistant with Multiple Tools & Memory",
    "Project 03: RAG & MCP Multi-Agent Knowledge Orchestration System",
    "Project 04: AI-Powered Business Operations Automation System",
    "Project 05: AI Customer Support Agent",
  ],
  assessmentsValue: "6 Quizzes + 5 Assignments",
  assessmentsText:
    "Six strict 90% pass-gate Module Quizzes and five interleaved hands-on assignments mirroring real AI automation engineering tasks.",
  certificateValue: "Certificate + Badge & Mock Interview",
  trackingNumber: "PLA-YYYY-N8N-XXXXX",
  includesMockInterview: true,
  faculty: [
    {
      moduleLabel: "Modules 1–2 · Classes 1–8: AI Foundations & Orchestration",
      accent: "sky",
      name: "Professor YT",
      role: "Curated AI Engineering & n8n Faculty",
      focus: "LLMs, prompt engineering, structured outputs, APIs, n8n workflows & reliable orchestration",
    },
    {
      moduleLabel: "Modules 3–4 · Classes 9–16: Agents, RAG & MCP",
      accent: "emerald",
      name: "Professor YT & Agent Engineering Labs",
      focus: "Tool calling, agent memory, RAG evaluation, Model Context Protocol & multi-agent systems",
    },
    {
      moduleLabel: "Modules 5–6 · Classes 17–24: Business Automation & Production",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand AI Mentor & Mock Interviewer",
      focus: "Support/sales automation, voice agents, deployment, security, evals & career finale",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "n8n Automation Lab" },
    { accent: "rose", chip: "Professor YT" },
    { accent: "amber", chip: "Agent Engineering Lab" },
    { accent: "violet", chip: "Professor Tou" },
    { accent: "cyan", chip: "Professor Tou" },
  ],
};

const csShowcase: ShowcaseConfig = {
  roadmapHeading: "4-Milestone, 17-Week Core Track + Bonus",
  roadmapEyebrow: "MILESTONE ROADMAP",
  stageLabel: "Milestone",
  unitLabel: "weeks",
  classLabel: "Week",
  badgeFromTitle: true,
  classesValue: "17 Core Weeks + Bonus",
  portfolioValue: "3 Major Projects",
  portfolioIntro: "Production-ready CS projects showcased on",
  portfolioItems: [
    "Project 01: CLI Student Record & Matrix Engine in C",
    "Project 02: Custom STL-Inspired Data Structures Library",
    "Final Capstone: Graph Navigation & DP Resource Optimization Engine",
  ],
  assessmentsValue: "10 Assignments + 5 Quizzes",
  assessmentsText:
    "Ten graded coding assignments and five strict 90% pass-gate quizzes—including the Data Structures Midterm—mirroring real CS coursework and interviews.",
  certificateValue: "Certificate + Badge & Mock Interview",
  trackingNumber: "PLA-YYYY-CSF-XXXXX",
  includesMockInterview: true,
  faculty: [
    {
      moduleLabel: "Milestones 1–2 · Weeks 1–7: C & C++ Foundations",
      accent: "sky",
      name: "Professor YT",
      role: "Curated C, C++ & Systems Faculty",
      focus: "Control flow, arrays, strings, pointers, dynamic memory, OOP & custom comparators",
    },
    {
      moduleLabel: "Milestone 3 · Weeks 8–13: Data Structures",
      accent: "emerald",
      name: "Professor YT & DSA Visualizer Labs",
      focus: "Complexity, vectors, linked lists, stacks, queues, binary trees, BST, heaps & STL",
    },
    {
      moduleLabel: "Milestone 4 + Bonus · Graphs & Algorithms",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand DSA Mentor & Mock Interviewer",
      focus: "Graph traversal, shortest paths, DSU, dynamic programming, advanced algorithms & mock interview",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Professor YT & C++ Lab" },
    { accent: "rose", chip: "DSA Visualizer Lab" },
    { accent: "amber", chip: "Professor Tou" },
    { accent: "violet", chip: "Bonus Elective" },
  ],
};

const fdeShowcase: ShowcaseConfig = {
  roadmapHeading: "11-Milestone, 33-Class Roadmap",
  roadmapEyebrow: "FDE MILESTONE ROADMAP",
  stageLabel: "Milestone",
  unitLabel: "classes",
  classLabel: "Class",
  classesValue: "33 Core Classes",
  portfolioValue: "4 Projects + Capstone",
  portfolioIntro: "Client-ready engineering deliverables showcased on",
  portfolioItems: [
    "Project 01: Production Landing & Design System",
    "Project 02: Deployed Type-Safe React App",
    "Project 03: Full-Cycle Authenticated SaaS Web App",
    "Project 04: AI-Powered Full-Stack Product",
    "Final Capstone: End-to-End Client Solution Delivery",
  ],
  assessmentsValue: "14 Assignments + 4 Quizzes",
  assessmentsText:
    "Fourteen dense, rubric-graded interleaved assignments and four strict 90% quiz gates—including Foundation, Backend and Core gates—with Admin-approved Hands-On Experience Badge criteria.",
  certificateValue: "Certificate + Badge & Mock Defense",
  trackingNumber: "PLA-YYYY-FDE-XXXXX",
  includesMockInterview: true,
  mockInterviewLabel: "Mock Defense",
  faculty: [
    {
      moduleLabel: "Milestones 0–4 · Foundation: Software & AI-Native Engineering",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Software Engineering & AI-Native Faculty",
      focus: "Engineering mindset, JavaScript, TypeScript, React, agentic development & specification-driven delivery",
    },
    {
      moduleLabel: "Milestones 5–8 · Core Track: Full-Stack, Backend & AI",
      accent: "emerald",
      name: "Professor YT & Applied AI Engineering Labs",
      focus: "Next.js, shadcn/ui, BetterAuth, FastAPI, PostgreSQL, Supabase, security, RAG, tool calling & n8n",
    },
    {
      moduleLabel: "Milestones 9–10 · Discovery, Architecture & Delivery",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand Client Discovery & Technical Architecture Mentor",
      focus: "Discovery calls, requirements, solution scoping, MVP planning, client communication & mock defense",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Foundation Lab" },
    { accent: "rose", chip: "Professor YT" },
    { accent: "amber", chip: "Core Engineering Lab" },
    { accent: "violet", chip: "Applied AI Lab" },
    { accent: "cyan", chip: "Professor Tou" },
  ],
};

const cybShowcase: ShowcaseConfig = {
  roadmapHeading: "14-Milestone, 52-Class Roadmap",
  roadmapEyebrow: "SECURITY MILESTONE ROADMAP",
  stageLabel: "Milestone",
  unitLabel: "classes",
  classLabel: "Class",
  classesValue: "52 Classes",
  portfolioValue: "4 Projects + Capstone",
  portfolioIntro: "Security engagement deliverables showcased on",
  portfolioItems: [
    "Project 01: Web Application Security Audit Report",
    "Project 02: Executive & Technical VAPT Report",
    "Project 03: Purple Team Incident Response Playbook & Forensics Report",
    "Project 04: Agentic AI Threat Model & Defense Suite",
    "Final Capstone: End-to-End VAPT, SOC Detection & AI Security Defense Engagement",
  ],
  assessmentsValue: "18 Assignments + 5 Quizzes",
  assessmentsText:
    "Eighteen dense, rubric-graded hands-on security labs and five strict 90% quiz gates covering foundations, web security, offensive operations, defensive/cloud security and final mastery.",
  certificateValue: "Certificate + Badge & Mock Interview",
  trackingNumber: "PLA-YYYY-CYB-XXXXX",
  includesMockInterview: true,
  mockInterviewLabel: "Mock Interview",
  faculty: [
    {
      moduleLabel: "Milestones 1–4 · Cyber Foundations & Scripting",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Cyber Foundations & Offensive Security Faculty",
      focus: "Cyber law, Linux, networking, OS/database/cloud basics, Python, Bash & SQL investigations",
    },
    {
      moduleLabel: "Milestones 5–8 · Offensive Security, Web & VAPT",
      accent: "emerald",
      name: "Professor YT & Cyber Range Labs",
      focus: "Network hardening, OWASP Top 10, Burp Suite, recon, bug bounty, exploitation & VAPT reporting",
    },
    {
      moduleLabel: "Milestones 9–14 · Defense, Cloud, AI Security & GRC",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand Blue Team, AI Security & Mock Interviewer",
      focus: "SOC/SIEM/EDR, incident response, purple teaming, cloud/DevSecOps, agentic AI security, GRC & career",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Cyber Range Lab" },
    { accent: "rose", chip: "Professor YT" },
    { accent: "amber", chip: "Offensive Security Lab" },
    { accent: "violet", chip: "Professor Tou" },
    { accent: "cyan", chip: "GRC & Career Lab" },
  ],
};

const aieShowcase: ShowcaseConfig = {
  roadmapHeading: "6-Mission, 22-Module, 76-Class Roadmap",
  roadmapEyebrow: "AI ENGINEERING ROADMAP",
  stageLabel: "Module",
  unitLabel: "classes",
  classLabel: "Class",
  stripModulePrefix: true,
  groupByMission: true,
  showNonClassItems: true,
  classesValue: "76 Classes",
  portfolioValue: "6 Projects + Capstone",
  portfolioIntro: "Production AI engineering deliverables showcased on",
  portfolioItems: [
    "Project 01: PyTorch Multi-Modal Tabular, Vision & Graph Benchmark Suite",
    "Project 02: Mini-LLM Architecture from Scratch with RoPE, GQA, SwiGLU & Constrained Decoding",
    "Project 03: Domain-Aligned Reasoning Model with QLoRA + DPO/GRPO & Context Compaction",
    "Project 04: Multi-Agent Knowledge & Deep Research Platform with Hybrid RAG, MCP & LangGraph",
    "Project 05: Production vLLM/SGLang Gateway with Guardrails, Routing & Eval Harness",
    "Project 06: Sub-500ms Full-Duplex Voice AI Agent with Barge-In & Telephony",
    "Project 07: End-to-End Production Agentic & Voice AI Platform",
  ],
  assessmentsValue: "24 Assignments + 21 Quizzes",
  assessmentsText:
    "Twenty-four interleaved hands-on assignments and twenty-one strict 90% Module Quizzes mirroring production AI engineering work, plus Admin-approved Hands-On Experience Badge rubrics.",
  certificateValue: "Certificate + Badge & Mock Interview",
  trackingNumber: "PLA-YYYY-AIE-XXXXX",
  includesMockInterview: true,
  mockInterviewLabel: "Mock Interview",
  faculty: [
    {
      moduleLabel: "Missions 1–2 · ML/DL Foundations & Transformer Internals",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Machine Learning & LLM Architecture Faculty",
      focus: "ML/DL foundations, transformers, decoding, modern LLM architectures, inference engineering",
    },
    {
      moduleLabel: "Missions 3–4 · Fine-Tuning, RAG & Autonomous Agents",
      accent: "emerald",
      name: "Professor YT & AI Systems Labs",
      focus: "Post-training, alignment, context engineering, vector search, advanced RAG, MCP, multi-agent systems & LangGraph",
    },
    {
      moduleLabel: "Missions 5–6 · Production AI, Voice Agents & Interviews",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand AI Systems & Interview Mentor",
      focus: "Inference serving, evals, AI safety, multimodal systems, infrastructure, realtime voice agents, frontier AI & mock interview",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "ML & DL Lab" },
    { accent: "rose", chip: "Transformer Lab" },
    { accent: "amber", chip: "Alignment Lab" },
    { accent: "violet", chip: "RAG & Agent Lab" },
    { accent: "cyan", chip: "Professor Tou" },
  ],
};

const aisdShowcase: ShowcaseConfig = {
  roadmapHeading: "5-Mission, 15-Module, 42-Class Roadmap",
  roadmapEyebrow: "AI SYSTEM DESIGN ROADMAP",
  stageLabel: "Module",
  unitLabel: "classes",
  classLabel: "Class",
  stripModulePrefix: true,
  groupByMission: true,
  showNonClassItems: true,
  classesValue: "42 Classes",
  portfolioValue: "5 Projects + Capstone",
  portfolioIntro: "Production AI architecture case studies showcased on",
  portfolioItems: [
    "Project 01: High-Throughput Self-Hosted LLM Inference Cluster Design",
    "Project 02: Enterprise Multi-Source Knowledge Engine with Hybrid, Graph & Vectorless RAG",
    "Project 03: Multi-Agent Enterprise Operations Platform with AI Gateway, MCP & A2A",
    "Project 04: HIPAA/GDPR-Compliant Multi-Tenant Voice & Chat Platform with Dual-LLM Guardrails",
    "Project 05: End-to-End Observability, Eval Gate & Cost-Optimized Inference Pipeline",
    "Project 06: Full-Scale Production AI Platform Architecture & Reference Implementation",
  ],
  assessmentsValue: "16 Assignments + 15 Quizzes",
  assessmentsText:
    "Sixteen interleaved hands-on system design labs and fifteen strict 90% Module Quizzes covering production AI infrastructure, RAG, agents, voice, safety, compliance, observability and cost optimization.",
  certificateValue: "Certificate + Badge & Mock Interview",
  trackingNumber: "PLA-YYYY-AISD-XXXXX",
  includesMockInterview: true,
  mockInterviewLabel: "Mock Interview",
  faculty: [
    {
      moduleLabel: "Missions 1–2 · Infrastructure, Caching, Routing & RAG",
      accent: "sky",
      name: "Professor YT",
      role: "Curated AI Infrastructure & Search Faculty",
      focus: "Inference engines, GPU/hardware, prefill/decode scaling, estimation, caching, routing, vector DBs, embeddings, hybrid/Graph/vectorless RAG",
    },
    {
      moduleLabel: "Mission 3 · Serving, Gateway & Multi-Agent Systems",
      accent: "emerald",
      name: "Professor YT & AI Platform Labs",
      focus: "Streaming, async queues, TPM/RPM rate limits, AI gateway, MCP/skills/memory, multi-agent orchestration, sub-agents & A2A",
    },
    {
      moduleLabel: "Missions 4–5 · Voice, Safety, Compliance, Observability & Interviews",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand AI Architecture & Mock Interviewer",
      focus: "Multimodal/edge/voice systems, guardrails & red teaming, GDPR/HIPAA multi-tenancy, OpenTelemetry/evals, cost optimization & interview mastery",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Inference Lab" },
    { accent: "rose", chip: "Caching & RAG Lab" },
    { accent: "amber", chip: "Serving & Agent Lab" },
    { accent: "violet", chip: "Safety & Voice Lab" },
    { accent: "cyan", chip: "Professor Tou" },
  ],
};

const engShowcase: ShowcaseConfig = {
  roadmapHeading: "4-Mission, 8-Module, 60-Day Roadmap",
  roadmapEyebrow: "ENGLISH FLUENCY ROADMAP",
  stageLabel: "Module",
  unitLabel: "days",
  classLabel: "Day",
  badgeFromTitle: true,
  stripModulePrefix: true,
  groupByMission: true,
  showNonClassItems: true,
  classesValue: "60 Daily Classes",
  portfolioValue: "4 Portfolios + Capstone",
  portfolioIntro: "Recorded fluency deliverables showcased on",
  portfolioItems: [
    "Milestone Portfolio 01: Natural Self-Introduction & Everyday Fluency Recording",
    "Milestone Portfolio 02: Personal Story & Persuasive Opinion Speech",
    "Milestone Portfolio 03: Professional Phone Call, Meeting & Persuasive Email Pack",
    "Milestone Portfolio 04: 5-Minute Presentation, Interview Q&A & Idiomatic Fluency Showcase",
    "Final Capstone: 10-Minute All-Round Natural English Fluency Showcase",
  ],
  assessmentsValue: "60 Homeworks + 8 Quizzes",
  assessmentsText:
    "Sixty mandatory per-class homeworks—one after every 45-minute class with a strict sequential unlock gate—plus eight strict 90% Module Quizzes.",
  certificateValue: "Certificate + Badge & Mock Assessment",
  trackingNumber: "PLA-YYYY-ENG-XXXXX",
  includesMockInterview: true,
  mockInterviewLabel: "Mock Assessment",
  faculty: [
    {
      moduleLabel: "Missions 1–2 · Days 1–30: Pronunciation, Rhythm & Social Fluency",
      accent: "sky",
      name: "Professor YT",
      role: "Curated Spoken English, Pronunciation & Storytelling Faculty",
      focus: "Thinking in English, shadowing, pronunciation, spontaneous conversation, storytelling, opinions & listening",
    },
    {
      moduleLabel: "Missions 3–4 · Days 31–60: Professional English, Writing & Executive Presence",
      accent: "emerald",
      name: "Professor YT & Fluency Studio",
      focus: "Phone calls, meetings, idioms, cultural nuance, persuasive writing, presentations, interviews & spontaneous Q&A",
    },
    {
      moduleLabel: "All Missions · Daily Homework & Voice Assessment",
      accent: "rose",
      name: "Professor Tou",
      role: "On-Demand Fluency Coach & Live Voice Assessor",
      focus: "Sequential homework feedback, spoken fluency assessment, confidence coaching & final 10-minute showcase defense",
    },
  ],
  moduleMeta: [
    { accent: "sky", chip: "Professor YT" },
    { accent: "emerald", chip: "Fluency Studio" },
    { accent: "rose", chip: "Pronunciation Lab" },
    { accent: "amber", chip: "Storytelling Lab" },
    { accent: "violet", chip: "Professor Tou" },
    { accent: "cyan", chip: "Speaking Lab" },
  ],
};

function makeLanguageFluencyShowcase(
  language: string,
  trackingNumber: string,
  capstoneTitle: string,
): ShowcaseConfig {
  return {
    roadmapHeading: "6-Mission, 12-Module, 90-Day Roadmap",
    roadmapEyebrow: `${language.toUpperCase()} FLUENCY ROADMAP`,
    stageLabel: "Module",
    unitLabel: "days",
    classLabel: "Day",
    badgeFromTitle: true,
    stripModulePrefix: true,
    groupByMission: true,
    showNonClassItems: true,
    classesValue: "90 Daily Classes",
    portfolioValue: "6 Portfolios + Capstone",
    portfolioIntro: `${language} recorded fluency deliverables showcased on`,
    portfolioItems: [
      "Portfolio 01",
      "Portfolio 02",
      "Portfolio 03",
      "Portfolio 04",
      "Portfolio 05",
      "Portfolio 06",
      capstoneTitle,
    ],
    assessmentsValue: "90 Homeworks + 12 Quizzes",
    assessmentsText:
      "Ninety mandatory per-class homeworks with a strict sequential unlock gate, plus twelve strict 90% Module Quizzes.",
    certificateValue: "Certificate + Badge & Mock Assessment",
    trackingNumber,
    includesMockInterview: true,
    mockInterviewLabel: "Mock Assessment",
    faculty: [
      {
        moduleLabel: `Missions 1–2 · Days 1–30: ${language} Script, Sounds & Survival Speech`,
        accent: "sky",
        name: "Professor YT",
        role: `Curated ${language} Language Foundations Faculty`,
        focus: "Script, pronunciation, core grammar, survival dialogues and daily routines",
      },
      {
        moduleLabel: `Missions 3–4 · Days 31–60: ${language} Tenses, Stories & Opinions`,
        accent: "emerald",
        name: `Professor YT & ${language} Fluency Studio`,
        focus: "Past/future structures, storytelling, polite requests, opinions and intermediate conversation",
      },
      {
        moduleLabel: `Missions 5–6 · Days 61–90: ${language} Advanced Fluency & Capstone`,
        accent: "rose",
        name: "Professor Tou",
        role: "On-Demand Fluency Coach & Live Voice Assessor",
        focus: "Complex clauses, authentic listening, debate, error audit, capstone rehearsal and mock assessment",
      },
    ],
    moduleMeta: [
      { accent: "sky", chip: "Professor YT" },
      { accent: "emerald", chip: "Fluency Studio" },
      { accent: "rose", chip: "Pronunciation Lab" },
      { accent: "amber", chip: "Conversation Lab" },
      { accent: "violet", chip: "Professor Tou" },
      { accent: "cyan", chip: "Speaking Lab" },
    ],
  };
}

const turkishShowcase = makeLanguageFluencyShowcase(
  "Turkish",
  "PLA-YYYY-TUR-XXXXX",
  "Final Capstone: 10-Min Unscripted Turkish Talk & Live Conversation",
);
const chineseShowcase = makeLanguageFluencyShowcase(
  "Mandarin Chinese",
  "PLA-YYYY-CHN-XXXXX",
  "Final Capstone: 10-Min Unscripted Mandarin Talk & Live Conversation",
);
const arabicShowcase = makeLanguageFluencyShowcase(
  "Arabic",
  "PLA-YYYY-ARA-XXXXX",
  "Final Capstone: 10-Min Unscripted Arabic Talk & Live Conversation",
);

function genericShowcase(roadmap: PublicRoadmap): ShowcaseConfig {
  const allItems = roadmap.stages.flatMap((stage) => stage.items);
  const classCount = allItems.filter((item) => item.item_type === "class").length;
  const assignmentCount = allItems.filter((item) => item.item_type === "assignment").length;
  const quizCount = allItems.filter((item) => item.item_type === "quiz").length;
  const portfolioItems = allItems
    .filter((item) => item.item_type === "project" || item.item_type === "capstone")
    .map((item) => item.title);
  return {
    roadmapHeading: `${roadmap.stages.length}-Module, ${classCount}-Class Roadmap`,
    roadmapEyebrow: "CURRICULUM ROADMAP",
    stageLabel: "Module",
    unitLabel: "classes",
    classLabel: "Class",
    classesValue: `${classCount} Classes`,
    portfolioValue: `${Math.max(portfolioItems.length, 1)} Projects`,
    portfolioIntro: "Graded deliverables showcased on",
    portfolioItems: portfolioItems.length ? portfolioItems : ["Course Capstone Portfolio"],
    assessmentsValue: `${assignmentCount} Assignments + ${quizCount} Quizzes`,
    assessmentsText: "Interleaved hands-on assignments and strict 90% module quizzes with Admin-approved rubrics.",
    certificateValue: "Certificate + Badge",
    trackingNumber: "PLA-YYYY-CERT-XXXXX",
    includesMockInterview: false,
    faculty: [
      {
        moduleLabel: "Course Faculty",
        accent: "sky",
        name: "Professor YT",
        role: "Curated Course Faculty",
        focus: "Structured video classes, guided practice and project mentorship",
      },
      {
        moduleLabel: "On-Demand Support",
        accent: "emerald",
        name: "Professor Tou",
        role: "On-Demand AI Mentor & Interviewer",
        focus: "Doubt solving, Socratic hints, mock interviews and portfolio defense",
      },
    ],
    moduleMeta: [
      { accent: "sky", chip: "Professor YT" },
      { accent: "emerald", chip: "Guided Practice" },
      { accent: "rose", chip: "Project Studio" },
      { accent: "amber", chip: "Professor Tou" },
      { accent: "violet", chip: "Faculty" },
      { accent: "cyan", chip: "Workshop" },
    ],
  };
}

function classTitle(title: string) {
  return title.replace(
    /^(?:(?:Bonus\s+)?Week(?:\s+\d+)?|Day\s+\d+|Class\s+\d+|Homework\s+\d+|Assignment\s+\d+|Quiz\s+\d+|Project\s+\d+|Portfolio\s+\d+|Milestone Portfolio\s+\d+|Final Capstone)\s*[:.\-–—]\s*/i,
    "",
  );
}

function itemBadge(title: string, itemType: string, classNumber: number, config: ShowcaseConfig) {
  if (itemType === "class" || itemType === "conceptual_session") {
    return classBadge(title, classNumber, config);
  }
  const match = title.match(/^(Homework\s+\d+|Assignment\s+\d+|Quiz\s+\d+|Project\s+\d+|Portfolio\s+\d+|Milestone Portfolio\s+\d+|Final Capstone)/i);
  return match ? match[1] : itemTypeLabel(itemType);
}

function itemNote(itemType: string) {
  switch (itemType) {
    case "assignment": return "Mandatory homework · submit to unlock the next lesson";
    case "quiz": return "90% pass gate · 20 questions · 20 minutes";
    case "project": return "Milestone portfolio deliverable";
    case "capstone": return "Final capstone showcase";
    case "mock_interview": return "Live voice assessment with Professor Tou";
    default: return itemTypeLabel(itemType);
  }
}

function itemTypeLabel(itemType: string) {
  switch (itemType) {
    case "assignment": return "Assignment";
    case "quiz": return "Quiz Gate";
    case "project": return "Project";
    case "capstone": return "Capstone";
    case "mock_interview": return "Mock Interview";
    case "conceptual_session": return "Conceptual";
    default: return "Item";
  }
}

function classBadge(title: string, number: number, config: ShowcaseConfig) {
  if (config.badgeFromTitle) {
    const match = title.match(/^((?:Bonus\s+)?Week(?:\s+\d+)?|Day\s+\d+)\s*[:.\-–—]/i);
    if (match) return match[1];
  }
  return `${config.classLabel ?? "Class"} ${String(number).padStart(2, "0")}`;
}

function durationText(minutes: number) {
  const hours = Math.max(1, Math.round(minutes / 60));
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export function RoadmapShowcase({ roadmap }: { roadmap: PublicRoadmap }) {
  const config = roadmap.course.code === "PL-N8N-201"
    ? n8nShowcase
    : roadmap.course.code === "PL-CSF-101"
      ? csShowcase
      : roadmap.course.code === "PL-FDE-201"
        ? fdeShowcase
        : roadmap.course.code === "PL-CYB-201"
          ? cybShowcase
          : roadmap.course.code === "PL-AIE-401"
            ? aieShowcase
            : roadmap.course.code === "PL-AISD-402"
              ? aisdShowcase
              : roadmap.course.code === "PL-ENG-101"
                ? engShowcase
                : roadmap.course.code === "PL-TUR-101"
                  ? turkishShowcase
                  : roadmap.course.code === "PL-CHN-101"
                    ? chineseShowcase
                    : roadmap.course.code === "PL-ARA-101"
                      ? arabicShowcase
                      : financeShowcase;
  const resolvedConfig = ["PL-FIN-101", "PL-N8N-201", "PL-CSF-101", "PL-FDE-201", "PL-CYB-201", "PL-AIE-401",
    "PL-AISD-402", "PL-ENG-101", "PL-TUR-101", "PL-CHN-101", "PL-ARA-101"].includes(roadmap.course.code)
    ? config
    : genericShowcase(roadmap);

  const ordered = [...roadmap.stages].sort((a,b) => a.order_index - b.order_index);
  const numbered = ordered.flatMap(stage => stage.items.filter(i => i.item_type === "class")
    .sort((a,b) => a.order_index - b.order_index).map(item => ({stage,item})))
    .map((entry,index) => ({...entry, classNumber:index+1}));
  const modules = ordered.map(stage => ({stage, classes:numbered.filter(entry => entry.stage === stage)}));
  const totalClasses = numbered.length;
  const classNumberById = new Map<string, number>();
  for (const mod of modules) {
    for (const entry of mod.classes) classNumberById.set(entry.item.id, entry.classNumber);
  }

  function renderModule({ stage, classes }: (typeof modules)[number]) {
    const meta =
      resolvedConfig.moduleMeta[(stage.order_index - 1) % resolvedConfig.moduleMeta.length] ?? {
        accent: "emerald",
        chip: "PL Academy Faculty",
      };
    const done = 0;
    const percent = classes.length ? (done / classes.length) * 100 : 0;
    const mission = roadmap.missions.find((entry) => entry.id === stage.mission_id);
    const isBonus = mission?.is_bonus_reward || mission?.track_key === "bonus";
    const missionMilestone = mission?.title.match(/^(Milestone\s+\d+)/i)?.[1];
    const moduleTitleMatch = resolvedConfig.stripModulePrefix
      ? stage.title.match(/^((?:Module|M)\s*\d+(?:\s*\([^)]*\))?)\s*[:.\-–—]\s*/i)
      : null;
    const moduleLabel = moduleTitleMatch
      ? moduleTitleMatch[1]
      : isBonus
        ? "Bonus"
        : missionMilestone ?? `${resolvedConfig.stageLabel ?? "Module"} ${String(stage.order_index).padStart(2, "0")}`;
    const displayTitle = moduleTitleMatch ? stage.title.slice(moduleTitleMatch[0].length) : stage.title;
    const orderedItems = interleaveCurriculumItems(
      [...stage.items].sort((a, b) => a.order_index - b.order_index),
    );

    return (
      <article key={stage.id} className={styles.moduleBlock} data-accent={meta.accent}>
        <header className={styles.moduleBanner} aria-label={`${moduleLabel}: ${displayTitle}`}>
          <span className={styles.moduleBadge}>{moduleLabel}</span>
          <div className={styles.moduleBannerTitle}>
            <h3>{displayTitle}</h3>
            <span>{classes.length} {resolvedConfig.unitLabel ?? "classes"}</span>
          </div>
          <div className={styles.moduleProgress}>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={classes.length}
              aria-valuenow={done}
              aria-label={`${displayTitle} completion`}
            >
              <span style={{ width: `${percent}%` }} />
            </div>
            <span>
              {done} of {classes.length} done
            </span>
          </div>
          <span className={styles.facultyChip}>{meta.chip}</span>
        </header>
        <svg className={styles.timelineConnector} viewBox="0 0 4 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="2" y1="0" x2="2" y2="100" />
        </svg>
        <ol className={styles.classTimeline}>
          {orderedItems.map((item) => {
            const isSession = item.item_type === "class" || item.item_type === "conceptual_session";
            const number = classNumberById.get(item.id) ?? 0;
            return (
              <li key={item.id} className={styles.classRow} data-item-type={item.item_type}>
                <span className={styles.classBadge}>
                  {itemBadge(item.title, item.item_type, number, resolvedConfig)}
                </span>
                <div className={styles.classMain}>
                  <h4>{classTitle(item.title)}</h4>
                  <p>
                    {isSession
                      ? `9:00 PM · ${durationText(item.target_duration_minutes)}`
                      : itemNote(item.item_type)}
                  </p>
                </div>
                <div className={styles.conceptBox}>
                  <span className={styles.conceptLabel}>
                    {isSession ? "Concepts & tools" : itemTypeLabel(item.item_type)}
                  </span>
                  {item.topic_bullets.length > 0 ? (
                    <ul className={styles.conceptList}>
                      {item.topic_bullets.map((bullet, index) => (
                        <li key={index}>{bullet}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>{itemNote(item.item_type)}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </article>
    );
  }

  return (
    <div className={styles.showcase}>
      <section
        className={styles.showcaseSection}
        aria-labelledby="what-you-get-title"
        aria-label="WHAT YOU GET — Built to get you job-ready"
      >
        <header className={styles.showcaseHeader}>
          <p className={styles.eyebrow}>WHAT YOU GET</p>
          <h2 id="what-you-get-title">Built to get you job-ready</h2>
        </header>
        <div className={styles.benefitGrid}>
          <article className={styles.benefitCard}>
            <div className={styles.benefitTop}>
              <span className={styles.benefitLabel}>Curated Classes</span>
              <strong className={styles.benefitValue}>
                {resolvedConfig.classesValue === "12" ? (totalClasses || 12) : resolvedConfig.classesValue}
              </strong>
            </div>
            <p className={styles.benefitText}>
              ~2 hours structured classes unlocking at 9:00 PM with recordings/resources always available.
            </p>
          </article>
          <article className={styles.benefitCard}>
            <div className={styles.benefitTop}>
              <span className={styles.benefitLabel}>Portfolio</span>
              <strong className={styles.benefitValue}>{resolvedConfig.portfolioValue}</strong>
            </div>
            <p className={styles.benefitText}>
              {resolvedConfig.portfolioIntro} <code>/verify/[trackingNo]</code>:
            </p>
            <ul className={styles.portfolioList}>
              {resolvedConfig.portfolioItems.map((model) => (
                <li key={model}>{model}</li>
              ))}
            </ul>
          </article>
          <article className={styles.benefitCard}>
            <div className={styles.benefitTop}>
              <span className={styles.benefitLabel}>Assessments</span>
              <strong className={styles.benefitValue}>{resolvedConfig.assessmentsValue}</strong>
            </div>
            <p className={styles.benefitText}>{resolvedConfig.assessmentsText}</p>
          </article>
          <article className={styles.benefitCard}>
            <div className={styles.benefitTop}>
              <span className={styles.benefitLabel}>Certificate</span>
              <strong className={styles.benefitValue}>{resolvedConfig.certificateValue}</strong>
            </div>
            <p className={styles.benefitText}>
              MIT-style verifiable completion certificate with Tracking Number (
              <code>{resolvedConfig.trackingNumber}</code>) + Admin-verified{" "}
              <strong>Hands-On Experience Badge</strong>
              {resolvedConfig.includesMockInterview
                ? ` & Professor Tou Live Voice ${resolvedConfig.mockInterviewLabel ?? "Mock Interview"}.`
                : "."}
            </p>
          </article>
        </div>
      </section>

      <section
        className={styles.showcaseSection}
        aria-labelledby="mentors-faculty-title"
        aria-label="MENTORS & FACULTY — Learn from people who do the job"
      >
        <header className={styles.showcaseHeader}>
          <p className={styles.eyebrow}>MENTORS &amp; FACULTY</p>
          <h2 id="mentors-faculty-title">Learn from people who do the job</h2>
        </header>
        <div className={styles.facultyGrid}>
          {resolvedConfig.faculty.map((member) => (
            <article key={member.moduleLabel} className={styles.facultyCard} data-accent={member.accent}>
              <p className={styles.facultyModule}>{member.moduleLabel}</p>
              <h3>{member.name}</h3>
              {member.role && <p className={styles.facultyRole}>({member.role})</p>}
              <p className={styles.facultyFocus}>{member.focus}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.showcaseSection} aria-labelledby="curriculum-roadmap-title">
        <header className={styles.showcaseHeader}>
          <p className={styles.eyebrow}>{resolvedConfig.roadmapEyebrow ?? "CURRICULUM ROADMAP"}</p>
          <h2 id="curriculum-roadmap-title">{resolvedConfig.roadmapHeading}</h2>
        </header>
        {resolvedConfig.groupByMission ? (
          [...roadmap.missions]
            .sort((a, b) => a.order_index - b.order_index)
            .map((mission) => {
              const missionModules = modules.filter(({ stage }) => stage.mission_id === mission.id);
              if (!missionModules.length) return null;
              const missionItems = missionModules.flatMap(({ stage }) => stage.items);
              const classCount = missionItems.filter((item) => item.item_type === "class").length;
              const assignmentCount = missionItems.filter((item) => item.item_type === "assignment").length;
              const quizCount = missionItems.filter((item) => item.item_type === "quiz").length;
              return (
                <details key={mission.id} className={styles.missionGroup} open>
                  <summary className={styles.missionSummary}>
                    <span>{mission.title}</span>
                    <span className={styles.missionMeta}>
                      {missionModules.length} modules · {classCount} classes · {assignmentCount} assignments · {quizCount} quizzes
                    </span>
                  </summary>
                  <div className={styles.moduleList}>{missionModules.map(renderModule)}</div>
                </details>
              );
            })
        ) : (
          <div className={styles.moduleList}>{modules.map(renderModule)}</div>
        )}
      </section>
    </div>
  );
}
