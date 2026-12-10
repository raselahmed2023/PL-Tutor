import { nanoid } from "nanoid";
import { integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { gemReasons } from "./domains";

export const gemTransactions = pgTable("gem_transactions", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason", gemReasons).notNull(),
  referenceId: text("reference_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("gem_transactions_key").on(t.userId, t.reason, t.referenceId),
  gemReasons.check(t.reason),
]);

