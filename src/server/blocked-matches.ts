/**
 * Videos a reviewer rejected for one lesson. They match on keywords but teach something else.
 * Keyed by course code, then the exact lesson title. The same video stays available to every other lesson.
 */
export const BLOCKED_MATCHES: Record<string, Record<string, readonly string[]>> = {
  "PL-AIE-401": {
    "Class 43: LangChain, LangGraph, Claude Code & Cursor": ["vwme_LkfMgE"], // SpaceX buying Cursor (news)
  },
  "PL-AISD-402": {
    "Class 01: AI vs. Regular System Design, Tokens, BPE & QKV Recap": ["YXowceUKYJI"], // KV cache routing on Kubernetes
    "Class 03: AI Hardware & Inference Metrics — GPU HBM, TPU, LPU SRAM, TTFT, TPS, TPOT & Token Billing": ["YXowceUKYJI"],
  },
  "PL-BI-201": {
    "Class 02: SQL for Business Intelligence & Analytical Queries": ["aTxnaf36QpY"], // Looker derived tables
    "Class 05: Power Query M Transformations & BI Data Modeling": ["wttf52gAkyg"], // DAX engines
    "Class 07: Tableau & Looker Interactive Dashboards": ["UFwJbiXNFZ0"], // Power BI live connection
  },
  "PL-CYB-201": {
    "Class 10: Python for Networks": ["VgI9P-KneYo"], // Envoy Proxy zero days
    "Class 42: Security in CI": ["iR4Cy-RURbo", "STM3EUvL7wg"], // AI agent sandboxes, Security+ control types
  },
  "PL-DA-101": {
    "Class 03: Power BI Data Models & DAX Measures": ["Q3YY1Ue9j-k"], // Excel pivot table slicer
    "Class 04: SQL Joins, Aggregations & CTEs": ["E7gQ-PgYkMc"], // Excel VLOOKUP
  },
  "PL-ENG-101": {
    "Day 49: Interview Introductions & STAR Stories": ["E38hTC6ckdQ", "xjfcmiXkwlg"], // IELTS speaking, shadowing drill
  },
  "PL-FIN-101": {
    "Class 11: Annual Budget Consolidation & Management Reporting": ["1AUBZbbk53g", "9SLcjmgrCaE"], // 3-statement model, labour cost
  },
};

export function isBlockedMatch(courseCode: string | undefined, lessonTitle: string, videoId: string) {
  return BLOCKED_MATCHES[courseCode ?? ""]?.[lessonTitle]?.includes(videoId) ?? false;
}
