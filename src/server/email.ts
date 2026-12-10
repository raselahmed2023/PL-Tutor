import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";

export async function sendPendingWelcomeEmail(userId: string) {
  const pending = and(eq(user.id, userId), isNull(user.welcomeEmailSentAt));
  const [learner] = await db.select({
    name: user.name,
    email: user.email,
    studentCode: user.studentCode,
  }).from(user).where(pending);

  if (!learner) return;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Set RESEND_API_KEY and EMAIL_FROM to send welcome emails.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `welcome/${userId}`,
    },
    body: JSON.stringify({
      from,
      to: [learner.email],
      subject: "Welcome to PL Academy",
      text: [
        `Hello ${learner.name},`,
        "Welcome to PL Academy!",
        `Your student ID is ${learner.studentCode}. Keep it for your records.`,
        "Professor YT and Professor Tou",
      ].join("\n\n"),
    }),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}.`);
  await db.update(user).set({ welcomeEmailSentAt: new Date() }).where(pending);
}
