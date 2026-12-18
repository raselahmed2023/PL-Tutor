import type { ReadingResource } from "../src/lib/reading-resources";
import type { ClassSourcingRequest } from "../src/server/youtube-sourcer";

export interface CuratedReadingEntry {
  courses: string[];
  keywords: string[];
  resource: ReadingResource;
}

export const CURATED_READINGS: CuratedReadingEntry[] = [
  // ---------- Full-Stack / Web / TypeScript / Next.js / FastAPI / Databases ----------
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["html", "css", "dom", "semantic", "flexbox", "grid", "responsive", "browser", "frontend"],
    resource: {
      title: "Learn Web Development: HTML, CSS & Layout",
      url: "https://developer.mozilla.org/en-US/docs/Learn_web_development",
      source: "MDN Web Docs",
      summary: "Structured official guide covering semantic HTML, responsive CSS layout, and browser fundamentals.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201", "PL-PDM-201"],
    keywords: ["http", "rest", "fetch", "browser", "performance", "core web vitals", "accessibility", "frontend"],
    resource: {
      title: "web.dev Modern Web Engineering Articles",
      url: "https://web.dev/articles",
      source: "web.dev",
      summary: "Google Chrome team engineering deep dives on rendering performance, accessibility, and web APIs.",
      type: "blog",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["javascript", "async", "promise", "closure", "event loop", "dom", "es6", "fetch"],
    resource: {
      title: "JavaScript Reference & Asynchronous Programming",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript",
      source: "MDN Web Docs",
      summary: "Authoritative reference for modern JavaScript semantics, closures, promises, and execution context.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["typescript", "type", "generics", "interface", "union", "narrowing", "strict", "compiler"],
    resource: {
      title: "The TypeScript Handbook: Everyday Types & Generics",
      url: "https://www.typescriptlang.org/docs/handbook/intro.html",
      source: "TypeScript Handbook",
      summary: "Official TypeScript handbook explaining type inference, narrowing, generics, and type-safe APIs.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["react", "hook", "state", "component", "effect", "context", "render", "ui"],
    resource: {
      title: "React Learn: Thinking in React & State Architecture",
      url: "https://react.dev/learn",
      source: "React Docs",
      summary: "Interactive React documentation on component composition, state synchronization, and effect lifecycle.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["nextjs", "next.js", "app router", "rsc", "server component", "route handler", "ssr", "caching", "middleware"],
    resource: {
      title: "Next.js App Router Architecture & Server Components",
      url: "https://nextjs.org/docs/app",
      source: "Next.js Docs",
      summary: "Official Next.js App Router guide covering Server Components, streaming, caching, and Route Handlers.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["node", "nodejs", "express", "event loop", "stream", "backend", "api", "middleware", "auth"],
    resource: {
      title: "Node.js Learn: Event Loop & Asynchronous Backend Architecture",
      url: "https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick",
      source: "Node.js Docs",
      summary: "Canonical guide to how libuv, timers, promises, and non-blocking I/O work inside Node.js.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FSAI-201", "PL-AIE-401", "PL-AIML-301"],
    keywords: ["fastapi", "pydantic", "uvicorn", "async", "python api", "rest api", "backend", "streaming"],
    resource: {
      title: "FastAPI Tutorial & Async Request Handling",
      url: "https://fastapi.tiangolo.com/tutorial/",
      source: "FastAPI Docs",
      summary: "Step-by-step official documentation for Pydantic validation, dependency injection, and async endpoints.",
      type: "docs",
    },
  },
  {
    courses: ["PL-DEMO-101", "PL-FDE-201", "PL-FSAI-201", "PL-DA-101", "PL-BI-201"],
    keywords: ["sql", "table", "create table", "primary key", "foreign key", "schema", "postgres", "relational"],
    resource: {
      title: "PostgreSQL Tutorial: Tables, Keys & Core SQL Syntax",
      url: "https://www.postgresql.org/docs/current/tutorial-sql.html",
      source: "PostgreSQL Docs",
      summary: "Official step-by-step SQL introduction covering tables, primary/foreign keys, views, and joins.",
      type: "docs",
    },
  },
  {
    courses: ["PL-DEMO-101", "PL-FDE-201", "PL-FSAI-201", "PL-DA-101", "PL-BI-201"],
    keywords: ["sql", "postgres", "postgresql", "join", "query", "index", "normalization", "transaction", "acid", "schema", "relational"],
    resource: {
      title: "PostgreSQL Official Tutorial & SQL Query Guide",
      url: "https://www.postgresql.org/docs/current/queries.html",
      source: "PostgreSQL Docs",
      summary: "Official PostgreSQL reference on joins, grouping, filtering, subqueries, and relational design.",
      type: "docs",
    },
  },
  {
    courses: ["PL-DEMO-101", "PL-FDE-201", "PL-DA-101", "PL-BI-201", "PL-AISD-402"],
    keywords: ["index", "btree", "explain", "query plan", "performance", "transaction", "lock", "acid", "concurrency"],
    resource: {
      title: "PostgreSQL Indexes, EXPLAIN & Transaction Isolation",
      url: "https://www.postgresql.org/docs/current/indexes.html",
      source: "PostgreSQL Docs",
      summary: "Deep official documentation on B-tree/GIN index selection, query planning, and safe database concurrency.",
      type: "docs",
    },
  },
  {
    courses: ["PL-DA-101", "PL-BI-201"],
    keywords: ["window", "cte", "with", "partition", "rank", "lag", "lead", "aggregation", "analytics"],
    resource: {
      title: "PostgreSQL Window Functions & CTEs",
      url: "https://www.postgresql.org/docs/current/tutorial-window.html",
      source: "PostgreSQL Docs",
      summary: "Official SQL walkthrough for OVER(), PARTITION BY, ranking functions, and analytical queries.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201"],
    keywords: ["drizzle", "orm", "migration", "schema", "postgres", "typescript"],
    resource: {
      title: "Drizzle ORM: Type-Safe PostgreSQL Queries & Migrations",
      url: "https://orm.drizzle.team/docs/overview",
      source: "Drizzle Docs",
      summary: "Official guide for SQL-first schema modeling, prepared statements, and Drizzle Kit migrations.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201", "PL-CYB-201", "PL-AISD-402", "PL-AIE-401"],
    keywords: ["docker", "container", "dockerfile", "compose", "kubernetes", "deploy", "ci/cd", "devops", "nginx"],
    resource: {
      title: "Docker Get Started: Containers, Images & Compose",
      url: "https://docs.docker.com/get-started/",
      source: "Docker Docs",
      summary: "Official guide to reproducible container builds, multi-service Compose stacks, and runtime isolation.",
      type: "docs",
    },
  },
  {
    courses: ["PL-FDE-201", "PL-FSAI-201", "PL-AISD-402"],
    keywords: ["ci/cd", "github actions", "pipeline", "test", "deployment", "automation"],
    resource: {
      title: "GitHub Actions Documentation & CI/CD Workflows",
      url: "https://docs.github.com/en/actions",
      source: "GitHub Docs",
      summary: "Official manual for automated testing, build pipelines, secrets management, and continuous deployment.",
      type: "docs",
    },
  },

  // ---------- AI Engineering, Applied ML/DL, AI System Design, n8n ----------
  {
    courses: ["PL-AIE-401", "PL-AIML-301", "PL-FSAI-201", "PL-AISD-402"],
    keywords: ["transformer", "attention", "llm", "token", "self-attention", "embedding", "decoder", "kv cache"],
    resource: {
      title: "The Illustrated Transformer",
      url: "https://jalammar.github.io/illustrated-transformer/",
      source: "Jay Alammar",
      summary: "Visual step-by-step blog walkthrough of multi-head self-attention, positional encoding, and transformers.",
      type: "blog",
    },
  },
  {
    courses: ["PL-AIE-401", "PL-FSAI-201", "PL-N8N-201", "PL-AISD-402"],
    keywords: ["prompt", "eval", "evaluation", "rag", "structured output", "guardrail", "function calling", "tool"],
    resource: {
      title: "Anthropic Guide: Building Effective AI Agents & Workflows",
      url: "https://www.anthropic.com/engineering/building-effective-agents",
      source: "Anthropic Engineering",
      summary: "Production engineering patterns comparing deterministic workflows, routing, tool use, and autonomous agents.",
      type: "blog",
    },
  },
  {
    courses: ["PL-AIE-401", "PL-FSAI-201", "PL-N8N-201"],
    keywords: ["prompt", "system prompt", "few-shot", "chain of thought", "structured", "rubric", "eval"],
    resource: {
      title: "OpenAI Guide: Prompt Engineering & Evals Best Practices",
      url: "https://platform.openai.com/docs/guides/prompt-engineering",
      source: "OpenAI Docs",
      summary: "Official engineering reference for reliable instructions, structured extraction, and systematic LLM evaluation.",
      type: "docs",
    },
  },
  {
    courses: ["PL-AIE-401", "PL-FSAI-201", "PL-AISD-402"],
    keywords: ["rag", "vector", "pgvector", "embedding", "hybrid search", "retrieval", "chunking", "rerank"],
    resource: {
      title: "pgvector: Open-Source Vector Similarity Search for PostgreSQL",
      url: "https://github.com/pgvector/pgvector",
      source: "pgvector",
      summary: "Technical reference covering HNSW vs IVFFlat indexing, distance operators, and hybrid SQL vector retrieval.",
      type: "guide",
    },
  },
  {
    courses: ["PL-FSAI-201", "PL-AIE-401", "PL-FDE-201"],
    keywords: ["ai sdk", "streaming", "tool", "vercel ai", "chat", "multimodal", "agent"],
    resource: {
      title: "Vercel AI SDK: Streaming Text, Tools & Structured Objects",
      url: "https://ai-sdk.dev/docs/introduction",
      source: "Vercel AI SDK",
      summary: "Official TypeScript SDK guide for streaming LLM responses, typed tool invocation, and multi-provider adapters.",
      type: "docs",
    },
  },
  {
    courses: ["PL-AIE-401", "PL-AIML-301"],
    keywords: ["fine-tuning", "lora", "qlora", "peft", "huggingface", "tokenization", "dataset", "nlp", "transformer"],
    resource: {
      title: "Hugging Face LLM Course & PEFT Fine-Tuning Docs",
      url: "https://huggingface.co/learn/nlp-course",
      source: "Hugging Face",
      summary: "Comprehensive open course covering tokenization, pretrained transformers, datasets, and parameter-efficient fine-tuning.",
      type: "guide",
    },
  },
  {
    courses: ["PL-AIE-401", "PL-AISD-402"],
    keywords: ["vllm", "inference", "quantization", "kv cache", "pagedattention", "throughput", "latency", "serving"],
    resource: {
      title: "vLLM Documentation: High-Throughput LLM Serving",
      url: "https://docs.vllm.ai/en/latest/",
      source: "vLLM Docs",
      summary: "Official reference on PagedAttention, continuous batching, quantization formats, and GPU inference optimization.",
      type: "docs",
    },
  },
  {
    courses: ["PL-AIML-301", "PL-AIE-401"],
    keywords: ["pytorch", "tensor", "autograd", "neural network", "backpropagation", "cnn", "training", "gpu", "deep learning"],
    resource: {
      title: "PyTorch Tutorials: Tensors, Autograd & Neural Networks",
      url: "https://pytorch.org/tutorials/beginner/basics/intro.html",
      source: "PyTorch Docs",
      summary: "Official hands-on guide to tensor computation graphs, loss optimization, and modular neural architectures.",
      type: "docs",
    },
  },
  {
    courses: ["PL-AIML-301", "PL-DA-101"],
    keywords: ["regression", "classification", "random forest", "xgboost", "gradient boosting", "clustering", "scikit", "cross-validation", "feature"],
    resource: {
      title: "scikit-learn User Guide: Supervised, Unsupervised & Model Evaluation",
      url: "https://scikit-learn.org/stable/user_guide.html",
      source: "scikit-learn Docs",
      summary: "Official ML guide for feature pipelines, cross-validation, tree ensembles, and bias-variance diagnostics.",
      type: "docs",
    },
  },
  {
    courses: ["PL-AISD-402", "PL-FDE-201", "PL-FSAI-201"],
    keywords: ["distributed", "system design", "caching", "queue", "scaling", "consistency", "latency", "architecture", "microservice"],
    resource: {
      title: "Patterns of Distributed Systems & Software Architecture",
      url: "https://martinfowler.com/articles/patterns-of-distributed-systems/",
      source: "Martin Fowler",
      summary: "Authoritative engineering series explaining replication logs, heartbeats, partitioning, caching, and fault tolerance.",
      type: "blog",
    },
  },
  {
    courses: ["PL-N8N-201", "PL-AIE-401"],
    keywords: ["n8n", "workflow", "webhook", "trigger", "automation", "json", "node", "http request", "error", "retry"],
    resource: {
      title: "n8n Official Documentation: Workflows, Webhooks & Error Handling",
      url: "https://docs.n8n.io/workflows/",
      source: "n8n Docs",
      summary: "Official guide for building deterministic automation graphs, webhook triggers, retries, and AI agent nodes.",
      type: "docs",
    },
  },
  {
    courses: ["PL-N8N-201", "PL-AIE-401", "PL-FSAI-201"],
    keywords: ["mcp", "model context protocol", "agent", "tool", "langchain", "n8n ai"],
    resource: {
      title: "Model Context Protocol (MCP) Architecture Introduction",
      url: "https://modelcontextprotocol.io/introduction",
      source: "MCP Specification",
      summary: "Official protocol specification for connecting AI applications securely to external tools and data sources.",
      type: "docs",
    },
  },

  // ---------- Cybersecurity (PL-CYB-201) ----------
  {
    courses: ["PL-CYB-201", "PL-FDE-201", "PL-FSAI-201"],
    keywords: ["owasp", "xss", "sql injection", "csrf", "vulnerability", "auth", "access control", "web security"],
    resource: {
      title: "OWASP Top 10 & Application Security Cheat Sheet Series",
      url: "https://owasp.org/www-project-top-ten/",
      source: "OWASP",
      summary: "Industry-standard taxonomy and defensive engineering patterns for broken access control, injection, and auth flaws.",
      type: "guide",
    },
  },
  {
    courses: ["PL-CYB-201", "PL-FDE-201"],
    keywords: ["session", "jwt", "oauth", "mfa", "password", "authentication", "authorization", "iam", "tls", "cryptography"],
    resource: {
      title: "OWASP Authentication & Cryptography Cheat Sheets",
      url: "https://cheatsheetseries.owasp.org/",
      source: "OWASP Cheat Sheets",
      summary: "Actionable defensive checklists for session lifecycle, password hashing, TLS configuration, and least privilege.",
      type: "docs",
    },
  },
  {
    courses: ["PL-CYB-201"],
    keywords: ["pentest", "recon", "burp", "exploit", "web security", "ssrf", "idor", "threat modeling"],
    resource: {
      title: "PortSwigger Web Security Academy Reference",
      url: "https://portswigger.net/web-security",
      source: "PortSwigger Academy",
      summary: "Hands-on security engineering materials covering SSRF, IDOR, injection testing, and HTTP request analysis.",
      type: "guide",
    },
  },
  {
    courses: ["PL-CYB-201"],
    keywords: ["packet", "tcp", "udp", "dns", "network", "firewall", "wireshark", "nmap", "linux", "siem", "log"],
    resource: {
      title: "Wireshark User Guide: Packet Inspection & Protocol Analysis",
      url: "https://www.wireshark.org/docs/wsug_html_chunked/",
      source: "Wireshark Docs",
      summary: "Official technical manual for packet capture filtering, TLS handshake inspection, and network forensics.",
      type: "docs",
    },
  },

  // ---------- CS Foundations, DSA, Coding Interviews (PL-CSF-101, PL-DSA-101, PL-LC-201) ----------
  {
    courses: ["PL-CSF-101", "PL-DSA-101"],
    keywords: ["c programming", "pointer", "malloc", "struct", "array", "string", "memory", "bit", "binary"],
    resource: {
      title: "C Standard Library & Core Language Reference",
      url: "https://en.cppreference.com/w/c",
      source: "cppreference",
      summary: "Complete technical reference for C memory management, pointers, structs, and standard library functions.",
      type: "docs",
    },
  },
  {
    courses: ["PL-CSF-101", "PL-DSA-101", "PL-LC-201"],
    keywords: ["c++", "cpp", "stl", "vector", "map", "oop", "template", "reference", "polymorphism"],
    resource: {
      title: "Learn C++ & Modern STL Foundations",
      url: "https://www.learncpp.com/",
      source: "LearnCpp",
      summary: "Structured C++ handbook covering RAII, references, classes, object lifetimes, and STL containers.",
      type: "guide",
    },
  },
  {
    courses: ["PL-DSA-101", "PL-LC-201", "PL-CSF-101"],
    keywords: ["algorithm", "dynamic programming", "dp", "graph", "bfs", "dfs", "dijkstra", "topological", "tree", "segment tree", "trie", "binary search"],
    resource: {
      title: "CP-Algorithms: Graph, Tree & Dynamic Programming Guides",
      url: "https://cp-algorithms.com/",
      source: "CP-Algorithms",
      summary: "Mathematically rigorous algorithm articles with proofs and clean C++/Python implementations.",
      type: "guide",
    },
  },
  {
    courses: ["PL-DSA-101", "PL-LC-201", "PL-CSF-101"],
    keywords: ["sorting", "linked list", "stack", "queue", "heap", "hash", "two pointer", "sliding window", "recursion", "backtracking", "complexity"],
    resource: {
      title: "VisuAlgo: Interactive Data Structure & Algorithm Visualizations",
      url: "https://visualgo.net/en",
      source: "VisuAlgo",
      summary: "Visual step-by-step trace tool for sorting, BSTs, heaps, shortest paths, and recursion trees.",
      type: "guide",
    },
  },
  {
    courses: ["PL-LC-201", "PL-DSA-101", "PL-DA-101", "PL-AIML-301"],
    keywords: ["python", "collections", "heapq", "deque", "dict", "set", "comprehension", "recursion", "iteration"],
    resource: {
      title: "Python Official Data Structures & Collections Reference",
      url: "https://docs.python.org/3/tutorial/datastructures.html",
      source: "Python Docs",
      summary: "Official reference for lists, dictionaries, sets, deques, heaps, and Pythonic iteration patterns.",
      type: "docs",
    },
  },

  // ---------- Data Analytics & Power BI (PL-DA-101, PL-BI-201) ----------
  {
    courses: ["PL-BI-201", "PL-DA-101"],
    keywords: ["power bi", "star schema", "fact table", "dimension", "data warehouse", "semantic model", "relationship", "modeling"],
    resource: {
      title: "Microsoft Learn: Understand Star Schema & Power BI Modeling",
      url: "https://learn.microsoft.com/en-us/power-bi/guidance/star-schema",
      source: "Microsoft Learn",
      summary: "Official Microsoft architecture guide explaining fact tables, dimensions, cardinality, and filter propagation.",
      type: "docs",
    },
  },
  {
    courses: ["PL-BI-201"],
    keywords: ["dax", "calculate", "filter context", "row context", "time intelligence", "measure", "iterator"],
    resource: {
      title: "Microsoft Learn: DAX Overview, CALCULATE & Filter Context",
      url: "https://learn.microsoft.com/en-us/dax/dax-overview",
      source: "Microsoft Learn",
      summary: "Official DAX specification covering evaluation context, context transition, and time-intelligence formulas.",
      type: "docs",
    },
  },
  {
    courses: ["PL-BI-201", "PL-DA-101"],
    keywords: ["power query", "etl", "clean", "transform", "unpivot", "m language", "rls", "row-level security"],
    resource: {
      title: "Microsoft Learn: Power Query Data Preparation & Transformations",
      url: "https://learn.microsoft.com/en-us/power-query/power-query-what-is-power-query",
      source: "Microsoft Learn",
      summary: "Official guide for repeatable ETL shaping, merging tables, unpivoting columns, and query folding.",
      type: "docs",
    },
  },
  {
    courses: ["PL-DA-101", "PL-BI-201", "PL-AIML-301"],
    keywords: ["pandas", "dataframe", "numpy", "eda", "exploratory", "matplotlib", "seaborn", "statistics", "correlation", "python"],
    resource: {
      title: "Pandas Official User Guide: Grouping, Reshaping & Time Series",
      url: "https://pandas.pydata.org/docs/user_guide/index.html",
      source: "Pandas Docs",
      summary: "Official Python DataFrame documentation for vectorized transforms, missing data, groupby, and merges.",
      type: "docs",
    },
  },
  {
    courses: ["PL-BI-201", "PL-DA-101", "PL-FIN-101"],
    keywords: ["dashboard", "kpi", "storytelling", "chart", "visualization", "executive", "report", "excel"],
    resource: {
      title: "Storytelling with Data: Effective Charts & Executive Reports",
      url: "https://www.storytellingwithdata.com/blog",
      source: "Storytelling with Data",
      summary: "Practical editorial essays on removing visual clutter, choosing right chart encodings, and framing KPIs.",
      type: "blog",
    },
  },

  // ---------- Product Management & UI/UX Design (PL-PDM-201) ----------
  {
    courses: ["PL-PDM-201"],
    keywords: ["product management", "discovery", "prd", "rice", "roadmap", "okr", "metric", "north star", "strategy", "stakeholder"],
    resource: {
      title: "SVPG Articles: Product Discovery, Empowered Teams & Strategy",
      url: "https://www.svpg.com/articles/",
      source: "Silicon Valley Product Group",
      summary: "Essays by Marty Cagan and SVPG partners on product discovery, outcome roadmaps, and risk validation.",
      type: "blog",
    },
  },
  {
    courses: ["PL-PDM-201", "PL-ART-102"],
    keywords: ["ux", "usability", "heuristic", "research", "wireframe", "user flow", "information architecture", "testing"],
    resource: {
      title: "Nielsen Norman Group: 10 Usability Heuristics & UX Research",
      url: "https://www.nngroup.com/articles/ten-usability-heuristics/",
      source: "Nielsen Norman Group",
      summary: "Evidence-based UX research guide covering usability heuristics, mental models, and user testing methods.",
      type: "blog",
    },
  },
  {
    courses: ["PL-PDM-201", "PL-ART-102", "PL-FDE-201"],
    keywords: ["figma", "auto-layout", "component", "design token", "design system", "prototype", "variant"],
    resource: {
      title: "Figma Help Center: Auto Layout, Components & Design Systems",
      url: "https://help.figma.com/hc/en-us/categories/360002051613-Design",
      source: "Figma Learn",
      summary: "Official documentation for responsive Auto Layout frames, component variants, variables, and prototyping.",
      type: "docs",
    },
  },
  {
    courses: ["PL-PDM-201", "PL-FDE-201"],
    keywords: ["wcag", "accessibility", "contrast", "screen reader", "aria", "a11y"],
    resource: {
      title: "W3C WCAG Accessibility Standards & Guidelines",
      url: "https://www.w3.org/WAI/standards-guidelines/wcag/",
      source: "W3C WAI",
      summary: "International accessibility reference covering contrast ratios, keyboard navigation, and semantic structure.",
      type: "docs",
    },
  },

  // ---------- Financial Modeling (PL-FIN-101) ----------
  {
    courses: ["PL-FIN-101"],
    keywords: ["income statement", "balance sheet", "cash flow", "3-statement", "three statement", "accounting", "ebitda", "working capital"],
    resource: {
      title: "Financial Statements: Income Statement, Balance Sheet & Cash Flow",
      url: "https://www.investopedia.com/terms/f/financial-statements.asp",
      source: "Investopedia",
      summary: "Clear structural breakdown of the three core financial statements and how operating items reconcile.",
      type: "guide",
    },
  },
  {
    courses: ["PL-FIN-101"],
    keywords: ["dcf", "discounted cash flow", "valuation", "terminal value", "npv", "irr", "time value", "free cash flow"],
    resource: {
      title: "Discounted Cash Flow (DCF) Valuation Formula & Walkthrough",
      url: "https://www.investopedia.com/terms/d/dcf.asp",
      source: "Investopedia",
      summary: "Step-by-step guide to projecting unlevered free cash flow, discount factors, and terminal valuation.",
      type: "guide",
    },
  },
  {
    courses: ["PL-FIN-101"],
    keywords: ["wacc", "cost of capital", "capm", "beta", "sensitivity", "scenario", "multiples", "valuation", "corporate finance"],
    resource: {
      title: "Aswath Damodaran Valuation Resources & Corporate Finance Notes",
      url: "https://pages.stern.nyu.edu/~adamodar/",
      source: "NYU Stern (Damodaran)",
      summary: "University valuation reference covering WACC, country risk, industry multiples, and cash flow modeling.",
      type: "guide",
    },
  },
  {
    courses: ["PL-FIN-101", "PL-DA-101"],
    keywords: ["financial modeling", "fp&a", "forecast", "budget", "excel", "variance", "revenue", "scenario"],
    resource: {
      title: "CFI Financial Modeling & FP&A Best Practices",
      url: "https://corporatefinanceinstitute.com/resources/financial-modeling/",
      source: "Corporate Finance Institute",
      summary: "Practical corporate finance articles on driver-based forecasting, three-statement linking, and model auditing.",
      type: "blog",
    },
  },

  // ---------- Spoken English Communication (PL-ENG-101) ----------
  {
    courses: ["PL-ENG-101"],
    keywords: ["pronunciation", "ipa", "phonetics", "stress", "intonation", "speaking", "fluency", "listening", "shadowing"],
    resource: {
      title: "BBC Learning English: Pronunciation, Listening & Everyday Speaking",
      url: "https://www.bbc.co.uk/learningenglish/",
      source: "BBC Learning English",
      summary: "Free BBC lessons covering clear English pronunciation, connected speech, everyday dialogues, and vocabulary.",
      type: "guide",
    },
  },
  {
    courses: ["PL-ENG-101"],
    keywords: ["conversation", "dialogue", "spontaneous", "interview", "presentation", "workplace", "storytelling", "debate", "email"],
    resource: {
      title: "British Council LearnEnglish: Speaking & Workplace Communication",
      url: "https://learnenglish.britishcouncil.org/skills/speaking",
      source: "British Council",
      summary: "Structured conversational scenarios and functional phrases for interviews, meetings, and spontaneous discussion.",
      type: "guide",
    },
  },
  {
    courses: ["PL-ENG-101"],
    keywords: ["grammar", "tense", "modal", "preposition", "conditional", "clause", "sentence", "vocabulary", "idiom", "phrasal"],
    resource: {
      title: "Cambridge Dictionary: English Grammar & Usage Reference",
      url: "https://dictionary.cambridge.org/grammar/british-grammar/",
      source: "Cambridge Dictionary",
      summary: "Authoritative grammar explanations for tenses, modal verbs, conditionals, and natural collocations.",
      type: "docs",
    },
  },

  // ---------- Turkish in Bangla (PL-TUR-101) ----------
  {
    courses: ["PL-TUR-101"],
    keywords: ["vowel harmony", "alphabet", "phonetics", "case", "suffix", "conjugation", "grammar", "tense", "pronunciation", "turkish"],
    resource: {
      title: "Turkish Tea Time: Vowel Harmony, Suffixes & Tense Guides",
      url: "https://www.turkishteatime.com/",
      source: "Turkish Tea Time",
      summary: "Clear structural explanations of Turkish 2-way/4-way vowel harmony, agglutinative suffixes, and verb tenses.",
      type: "guide",
    },
  },
  {
    courses: ["PL-TUR-101"],
    keywords: ["turkish", "greeting", "conversation", "vocabulary", "number", "question", "dialogue", "sentence", "syntax"],
    resource: {
      title: "Wikibooks Turkish: Script, Core Grammar & Everyday Phrases",
      url: "https://en.wikibooks.org/wiki/Turkish",
      source: "Wikibooks Turkish",
      summary: "Open-access grammatical overview from Turkish alphabet pronunciation through conversational sentence building.",
      type: "guide",
    },
  },
  {
    courses: ["PL-TUR-101"],
    keywords: ["turkish", "dictionary", "word", "noun", "verb", "idiom", "pronunciation"],
    resource: {
      title: "Turkish Language Association Official Dictionary (TDK)",
      url: "https://sozluk.gov.tr/",
      source: "TDK Official",
      summary: "Official Turkish lexical reference for accurate spelling, pronunciation, and word usage.",
      type: "docs",
    },
  },

  // ---------- Mandarin Chinese in Bangla (PL-CHN-101) ----------
  {
    courses: ["PL-CHN-101"],
    keywords: ["pinyin", "tone", "initial", "final", "pronunciation", "sandhi", "syllable", "phonetic"],
    resource: {
      title: "Yoyo Chinese Interactive Pinyin & Tone Reference Chart",
      url: "https://yoyochinese.com/chinese-learning-tools/Mandarin-Chinese-pronunciation-lesson/pinyin-chart-table",
      source: "Yoyo Chinese",
      summary: "Complete Mandarin Pinyin table covering initials, finals, four tones, neutral tone, and pronunciation audio.",
      type: "guide",
    },
  },
  {
    courses: ["PL-CHN-101"],
    keywords: ["grammar", "measure word", "particle", "hsk", "sentence", "aspect", "mandarin", "chinese", "question"],
    resource: {
      title: "AllSet Learning Chinese Grammar Wiki (HSK A1–B2)",
      url: "https://resources.allsetlearning.com/chinese/grammar/",
      source: "Chinese Grammar Wiki",
      summary: "Detailed grammar reference explaining word order, measure words, particles (了, 过, 吗), and HSK structures.",
      type: "docs",
    },
  },
  {
    courses: ["PL-CHN-101"],
    keywords: ["hanzi", "character", "radical", "stroke", "writing", "vocabulary", "reading"],
    resource: {
      title: "Arch Chinese: Radicals, Stroke Order & HSK Character Guide",
      url: "https://www.archchinese.com/",
      source: "Arch Chinese",
      summary: "Character decomposition guide teaching Chinese radicals, stroke sequence rules, and compound vocabulary.",
      type: "guide",
    },
  },

  // ---------- Arabic in Bangla (PL-ARA-101) ----------
  {
    courses: ["PL-ARA-101"],
    keywords: ["alphabet", "harakaat", "harakat", "letter", "sun", "moon", "reading", "phonetic", "pronunciation", "arabic"],
    resource: {
      title: "Madinah Arabic: Free Arabic Script & Grammar Lessons",
      url: "https://www.madinaharabic.com/learn-arabic.html",
      source: "Madinah Arabic",
      summary: "Structured beginner Arabic curriculum covering letter forms, harakaat vowels, sun/moon letters, and clauses.",
      type: "guide",
    },
  },
  {
    courses: ["PL-ARA-101"],
    keywords: ["verb", "noun", "pronoun", "grammar", "morphology", "root", "sentence", "conjugation", "case", "gender"],
    resource: {
      title: "Quranic Arabic Corpus: Morphology, Roots & Syntax Reference",
      url: "https://corpus.quran.com/documentation/",
      source: "Quranic Arabic Corpus",
      summary: "Linguistic documentation detailing triliteral Arabic roots, verb forms, noun cases, and sentence syntax.",
      type: "docs",
    },
  },
  {
    courses: ["PL-ARA-101"],
    keywords: ["conversation", "greeting", "dialogue", "vocabulary", "speaking", "arabic"],
    resource: {
      title: "Al Jazeera Learning Arabic: Guided Reading & Everyday Dialogue",
      url: "https://learning.aljazeera.net/en",
      source: "Al Jazeera Learning",
      summary: "Graded Arabic reading and situational conversation materials for building everyday comprehension.",
      type: "guide",
    },
  },

  // ---------- Graphic Design & Islamic Geometric Art (PL-ART-102) ----------
  {
    courses: ["PL-ART-102"],
    keywords: ["islamic", "girih", "tessellation", "symmetry", "rosette", "compass", "polygon", "geometric", "proportion"],
    resource: {
      title: "The Met Museum: Geometric Patterns in Islamic Art",
      url: "https://www.metmuseum.org/toah/hd/geom/hd_geom.htm",
      source: "The Met Museum",
      summary: "Curatorial essay explaining compass-and-straightedge grids, polygonal symmetry, and historic girih craft.",
      type: "blog",
    },
  },
  {
    courses: ["PL-ART-102"],
    keywords: ["girih", "islamic", "pattern", "symmetry", "star", "tessellation", "geometry"],
    resource: {
      title: "Pattern in Islamic Art: Construction & Geometric Archive",
      url: "https://patterninislamicart.com/",
      source: "Pattern in Islamic Art",
      summary: "Open academic archive illustrating 6-, 8-, 10-, and 12-fold geometric constructions and architectural tiles.",
      type: "guide",
    },
  },
  {
    courses: ["PL-ART-102", "PL-PDM-201"],
    keywords: ["typography", "font", "hierarchy", "kerning", "leading", "editorial", "layout", "grid"],
    resource: {
      title: "Butterick's Practical Typography: Hierarchy, Spacing & Grids",
      url: "https://practicaltypography.com/",
      source: "Practical Typography",
      summary: "Classic visual design reference on type pairing, line length, vertical rhythm, and readable composition.",
      type: "guide",
    },
  },
  {
    courses: ["PL-ART-102", "PL-PDM-201"],
    keywords: ["color", "palette", "contrast", "branding", "composition", "graphic design", "poster", "vector"],
    resource: {
      title: "Canva Color Wheel & Color Theory Combinations Guide",
      url: "https://www.canva.com/colors/color-wheel/",
      source: "Canva Design School",
      summary: "Interactive visual guide covering complementary, analogous, triadic, and high-contrast color systems.",
      type: "guide",
    },
  },
];

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9+.#/-]{2,}/g) ?? [])
    .map(w => w.replace(/s$/, ""));
}

/** Rank curated resources by course fit + topic/module/bullet overlap. */
export function matchCuratedReadings(request: ClassSourcingRequest): ReadingResource[] {
  const code = request.courseCode ?? "";
  const titleText = request.title.toLowerCase();
  const bodyText = [request.moduleTitle ?? "", ...(request.topicBullets ?? [])].join(" ").toLowerCase();
  const combinedTokens = new Set(tokenize(`${titleText} ${bodyText}`));

  const scored: Array<{ score: number; resource: ReadingResource }> = [];
  for (const entry of CURATED_READINGS) {
    const courseMatch = entry.courses.includes(code);
    let kwScore = 0;
    for (const kw of entry.keywords) {
      const normalized = kw.toLowerCase();
      if (titleText.includes(normalized)) kwScore += 6;
      else if (bodyText.includes(normalized)) kwScore += 3;
      else if (combinedTokens.has(normalized.replace(/s$/, ""))) kwScore += 2;
    }
    if (!courseMatch && kwScore < 6) continue;
    const totalScore = (courseMatch ? 10 : 0) + kwScore;
    scored.push({ score: totalScore, resource: entry.resource });
  }

  scored.sort((a, b) => b.score - a.score);
  const out: ReadingResource[] = [];
  const seen = new Set<string>();
  for (const { resource } of scored) {
    const key = resource.url.replace(/\/+$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(resource);
  }
  return out;
}
