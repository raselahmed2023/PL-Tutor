import { getTableName, inArray } from "drizzle-orm";
import { check, type AnyPgColumn } from "drizzle-orm/pg-core";

// Drizzle's text enum narrows TypeScript; a CHECK enforces the same values in PostgreSQL.
function textDomain<const Values extends [string, ...string[]]>(...values: Values) {
  return {
    enum: values,
    check(column: AnyPgColumn) {
      return check(
        `${getTableName(column.table)}_${column.name}_check`,
        inArray(column, values).inlineParams(),
      );
    },
  };
}

export const roles = textDomain("learner", "admin");
export const categories = textDomain("Science", "Business", "Art");
export const requestModes = textDomain("drive_link", "outline", "auto_research");
export const requestStatuses = textDomain("pending", "generating", "approved", "rejected");
export const missionTracks = textDomain(
  "shared",
  "industry",
  "thesis",
  "product_management",
  "product_design",
  "bonus",
);
export const selectedTracks = textDomain(
  "industry",
  "thesis",
  "product_management",
  "product_design",
);
export const itemTypes = textDomain(
  "class", "instruction", "conceptual_session", "assignment", "quiz", "project", "capstone", "mock_interview",
);
export const videoStatuses = textDomain("active", "broken");
export const quizStatuses = textDomain("in_progress", "passed", "failed", "terminated_tab_switch");
export const assignmentTypes = textDomain("optional_assignment", "module_project", "final_capstone");
export const reviewStatuses = textDomain("pending", "approved", "revision_requested");
export const gemReasons = textDomain("daily_video", "quiz_pass", "streak_bonus", "early_unlock_redeem");
export const blogCategories = textDomain("admin_update", "student_blog");
export const badgeTypes = textDomain("hands_on_experience");
export const noticeTargets = textDomain("course_all", "course_inactive", "specific_student");
