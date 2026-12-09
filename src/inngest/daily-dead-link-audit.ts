import { NonRetriableError } from "inngest";
import { inngest } from "./client";

export const dailyDeadLinkAudit = inngest.createFunction(
  { id: "daily-dead-link-audit" },
  { cron: "0 3 * * *" },
  async () => { throw new NonRetriableError("Job implementation is pending."); },
);
