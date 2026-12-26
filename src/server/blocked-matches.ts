/**
 * Videos a reviewer rejected for one lesson. They match on keywords but teach something else.
 * Keyed by course code, then the exact lesson title. The same video stays available to every other lesson.
 */
export const BLOCKED_MATCHES: Record<string, Record<string, readonly string[]>> = {
  "PL-AIE-401": {
    "Class 05: Unsupervised Learning & Dimensionality Reduction": ["3Adu4riBh3Y", "3ZgFZW-lO68", "0bswCmWZcXE", "BwXremQ-i6I", "1nI0hX9dvD4", "GxkR4EcrRVI"], // diffusion models (first and last), voice assistant, text features, agent and RAG failures
    "Class 12: CNNs, Detection & Segmentation": ["R5DiLFOMZrc", "P1pqJ3NlTdU"], // TransGAN paper, CNNs versus transformers
    "Class 13: LSTM, GRU & Sequence Modeling": ["cllFzkvrYmE", "VM2c-E1YGiw"], // GLOM vision paper, attention
    "Class 43: LangChain, LangGraph, Claude Code & Cursor": ["vwme_LkfMgE"], // SpaceX buying Cursor (news)
    "Class 61: Barge-In, Buffer Clearing, Backchannels & Overlap": ["OfY-T8CbKCA", "J4g5mwalOP8"], // fine-tuning metrics, audio evaluation scores
    "Class 66: Phone Calls, SIP/RTP, Phone ASR, DTMF, AMD & Outbound Agents": ["LfUsGv-ESbc"], // object detection
  },
  "PL-AISD-402": {
    "Class 01: AI vs. Regular System Design, Tokens, BPE & QKV Recap": ["YXowceUKYJI"], // KV cache routing on Kubernetes
    "Class 03: AI Hardware & Inference Metrics — GPU HBM, TPU, LPU SRAM, TTFT, TPS, TPOT & Token Billing": ["YXowceUKYJI"],
    "Class 42: Real-World Case Studies — Claude Code, Cursor & 10k-Call Voice Agent + Top 12 Scenarios": ["Qj4-GruzyDU", "l38XL9914fs"], // Facebook news feed design, Facebook post search design
  },
  "PL-ARA-101": {
    "Class 23: সংখ্যা ১–২০ ও গণনা": ["4_kxs_CqoQU", "HWIyYJKiAqQ"], // numbers 78 to 100, 23 to 54
    "Class 24: দশক, শতক ও দাম": ["4_kxs_CqoQU", "HWIyYJKiAqQ"], // numbers 78 to 100, 23 to 54
    "Class 26: অব্যয় في, من, إلى, على": ["lgnkVo1QH70"], // numbers from 1 to 100,000
    "Class 32: মূল পরিবার ও শব্দের ছাঁদ": ["kuf1MRcc4QE"], // present tense practice
    "Class 40: নেতিবাচকতা لا, ما, لم, لن": ["-x83W9H5rBM"], // food conversation
    "Class 57: বিভিন্ন উপভাষার শ্রবণ": ["oZI0dzpYiuo"], // advice on which dialect to pick
    "Class 58: কোড-সুইচিং ও ভাষার ধারা": ["uNOpNc2J8h8"], // talk on the Arabic novel
    "Class 62: উদ্ভূত ক্রিয়ার রূপ V–VII": ["2alPwhxegcQ"], // 200-word list
    "Class 64: সাধারণ উদ্ভূত ক্রিয়ার ছাঁদ": ["rOO53H8AxNk"], // 50-word list
    "Class 74: সমস্যা সমাধান ও দরকষাকষি": ["T2P9dFNnIYU"], // travel problems
    "Class 83: স্বতঃস্ফূর্ত প্রশ্নোত্তর ড্রিল": ["U5_Ovai1pQo"], // family phrases
  },
  "PL-BI-201": {
    "Class 02: SQL for Business Intelligence & Analytical Queries": ["aTxnaf36QpY"], // Looker derived tables
    "Class 05: Power Query M Transformations & BI Data Modeling": ["wttf52gAkyg", "dxp9Blp7XXk", "rBwOrhET7vE", "oXnLZyscX3o"], // DAX engines, twice, interview question, VertiPaq value encoding
    "Class 07: Tableau & Looker Interactive Dashboards": ["UFwJbiXNFZ0"], // Power BI live connection
  },
  "PL-CHN-101": {
    "Class 30: যাতায়াত ও কেনাকাটার রোলপ্লে": ["TpQMi-XQpJc"], // general course episode
    "Class 35: সময়কাল প্রকাশ ও 多久": ["kJ02U01TzmY"], // telling clock time
    "Class 36: অতীত অভিজ্ঞতা নিয়ে কথা বলা": ["n-BJBOUw88U"], // travel vocabulary
    "Class 40: স্থান ও বস্তুর বর্ণনা": ["XAeEErUCojk"], // place names for children
    "Class 52: কমপ্লিমেন্ট ও মোডাল রোলপ্লে": ["3c23nHiKPgA"], // spoken in Chinese only
    "Class 65: ধারাবাহিক সংযোগ 先/然后/再/最后": ["XPUytUhIvu8"], // HSK 3 word list
    "Class 66: গল্পের ধারাক্রম অনুশীলন": ["d35hu3VikCE"], // daily routine
    "Class 70: আনুষ্ঠানিক বার্তা ও WeChat শিষ্টাচার": ["he4cAOKsZIE"], // guide to using the WeChat app
    "Class 83: ৮০০+ সক্রিয় অক্ষর সমন্বয়": ["AKyu_qSOjVI", "UGVWA9yWvPU"], // first writing lesson, Chinese alphabet class
  },
  "PL-CSF-101": {
    "Class 09: Singly Linked List": ["bO5DasTsaRQ", "dU2Z5HWSGM0", "e6lZY5Yha8U", "-1E8ZMS0gSs"], // doubly linked list, flattening a binary tree, circular linked list, cycle detection only
  },
  "PL-CYB-201": {
    "Class 02: Lab Setup and AI Basics": ["IaJ2jXmljmM", "LyfG7SGRiZA"], // zero trust for AI agents, AI data governance
    "Class 10: Python for Networks": ["VgI9P-KneYo"], // Envoy Proxy zero days
    "Class 11: Bash and Logs": ["p9RsKDIGKvc"], // SOC career interview
    "Class 32: Privilege Escalation": ["xHJ0_Vm7lK8"], // AI agent permissions
    "Class 42: Security in CI": ["iR4Cy-RURbo", "STM3EUvL7wg"], // AI agent sandboxes, Security+ control types
    "Class 48: Law and Communication": ["SH3GGysk6GQ"], // career talk for police officers
  },
  "PL-DA-101": {
    "Class 03: Power BI Data Models & DAX Measures": ["Q3YY1Ue9j-k"], // Excel pivot table slicer
    "Class 04: SQL Joins, Aggregations & CTEs": ["E7gQ-PgYkMc"], // Excel VLOOKUP
  },
  "PL-ENG-101": {
    "Class 14: Story Snippets: Sharing Experiences in Conversation": ["wxj1RUZ6HCc"], // phone openers
    "Class 35: High-Stakes Clarity: Requests, Deadlines & Follow-Ups": ["JIOlcqvXFkU"], // IELTS essay structure
    "Class 49: Interview Introductions & STAR Stories": ["E38hTC6ckdQ", "xjfcmiXkwlg"], // IELTS speaking, shadowing drill
    "Class 52: Presentation + Interview Simulation": ["3zN7TjX7h18", "XJCxXcKGBg0"], // understanding fast speech, platform engineer screening
  },
  "PL-FIN-101": {
    "Class 10: Capex Feasibility & Project Financial Evaluation": ["dxViuSjRh1U", "JDdLdAUY-vc", "_4824rhQgDk", "XL71PBhcs2M", "bCCrACXrVPQ", "YmLsr4NQ-is", "n9NU8No-JbQ"], // cash flow templates and statements, DCF model steps, business valuation
    "Class 11: Annual Budget Consolidation & Management Reporting": ["1AUBZbbk53g", "9SLcjmgrCaE", "UMYDxmiVin4"], // 3-statement model, labour cost, another 3-statement model
  },
  "PL-FSAI-201": {
    "Class 08: Docker, NGINX, CI/CD & Observability": ["F7WMRXLUQRM"], // course advert
    "Bonus Class: System Design for AI Products": ["_nMpndIyaBU"], // Docker layer caching
  },
  "PL-LC-201": {
    "Class 07: Tries (Prefix Trees) & Heap / Priority Queue Patterns": ["V6H1qAeB-l4", "37E9ckMDdTk", "T8rD7XbUCLI", "9TJYWh0adfk", "C2rRzz-JDk8", "F9c7LpRZWVQ"], // Dijkstra, array basics, median of sorted arrays, search trees
    "Class 10: 1D Dynamic Programming & State Transitions": ["NPZn9jBrX8U"], // two-dimensional DP
    "Class 12: Greedy Algorithms & Interval Scheduling": ["1jCFUv-Xlqo"], // bubble sort
    "Class 13: Bit Manipulation & Timed Interview Synthesis": ["uZ0N_hZpyps"], // binary search
  },
  "PL-N8N-201": {
    "Class 21: Self-Hosting, Docker & Production Config": ["1mKJjQStGmg", "_1kruWn5s3c"], // GitHub Actions secrets, Playwright env files
  },
  "PL-PDM-201": {
    "Class 04: Core Product Metrics, Funnels & Activation": ["jJZiTCilUgw", "5qCxJTUSEqM", "z7B-n43enhE"], // becoming a product manager, general value webinar, general growth webinar
    "Class 07: North Star Metrics & A/B Testing Experimentation": ["LrKvzDrqCYw"], // launch checklist
    "Class 13: Cross-Functional Product Delivery, Critique & Launch Reviews": ["jc-Pl4n_d5E", "45aubDooFys"], // gamification, designing a product
  },
  "PL-TUR-101": {
    "Class 15: বাজার ও দাম-দর নিয়ে টিকে থাকার রোলপ্লে": ["ydV61asoLOk"], // vowel harmony
    "Class 16: -iyor বর্তমান অসমাপ্ত কাল গঠন ও স্বরসঙ্গতি": ["cz6tZVf8-GI"], // vowel harmony only
    "Class 17: -iyor-এর সাথে ব্যক্তিগত প্রত্যয়": ["pSqgh5BSYDQ"], // mixed tenses
    "Class 19: প্রশ্নবোধক mi ও বাক্যের শব্দক্রম": ["dAHgiObGpbg"], // conditional of the present tense
    "Class 21: কাজ ও ক্লাসের রুটিন নিয়ে কথোপকথন": ["4tsHppNldDI", "TC2QzN5PRZE"], // conditional of the present continuous, study tips
    "Class 31: নির্দিষ্ট অতীত কাল -di গঠন": ["m5xNCVTTpZM"], // reported past
    "Class 41: দৈনন্দিন তুর্কি বাগধারা ও সাংস্কৃতিক বাক্য": ["69I8WDeIba4"], // reported past of the optative
    "Class 42: চা সংস্কৃতি, আতিথেয়তা ও ভদ্র phrase": ["wbbPEgCEois"], // conditional of the reported past
    "Class 49: টিকিট ও রিজার্ভেশনের বাক্য": ["gitD_sAzmbs"], // conditional of the future tense
    "Class 53: সাধারণ বর্তমান -ir/-ar/-r গঠন": ["X7QH13ocRLE"], // present continuous
    "Class 57: পরামর্শ ও কর্তব্য -meli/-malı": ["WjW8VwLOn9s"], // aorist
    "Class 83: স্বতঃস্ফূর্ত প্রশ্নোত্তর ড্রিল": ["jRGT62cItkA"], // vowel harmony
  },
};

export function isBlockedMatch(courseCode: string | undefined, lessonTitle: string, videoId: string) {
  return BLOCKED_MATCHES[courseCode ?? ""]?.[lessonTitle]?.includes(videoId) ?? false;
}
