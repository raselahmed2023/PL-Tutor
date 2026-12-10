import { nanoid } from "nanoid";
import { sql } from "drizzle-orm";
import { pgTable, pgSequence, index, uniqueIndex, boolean, text, timestamp, integer, date } from "drizzle-orm/pg-core";
import { roles } from "./domains";

export const studentCodeSequence = pgSequence("student_code_seq");

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const user = pgTable("user", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  studentCode: text("student_code").notNull().unique().default(sql`
    'PLA-' || to_char(current_timestamp AT TIME ZONE 'UTC', 'YYYY') || '-' ||
    replace(format('%4s', nextval('student_code_seq')), ' ', '0')
  `),
  role: text("role", roles).default("learner").notNull(),
  timezone: text("timezone").default("UTC").notNull(),
  gemsBalance: integer("gems_balance").default(0).notNull(),
  currentStreak: integer("current_streak").default(0).notNull(),
  longestStreak: integer("longest_streak").default(0).notNull(),
  lastStreakDate: date("last_streak_date"),
  welcomeEmailSentAt: timestamp("welcome_email_sent_at", { withTimezone: true }),
  ...timestamps,
}, (t) => [roles.check(t.role)]);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey().$defaultFn(nanoid),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey().$defaultFn(nanoid),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    uniqueIndex("account_provider_account_key").on(table.providerId, table.accountId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey().$defaultFn(nanoid),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);
