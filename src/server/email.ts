import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";

export interface WelcomeEmailInput {
  name: string;
  studentCode: string;
  appUrl?: string;
}

export interface WelcomeEmailContent {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return character;
    }
  });
}

function defaultAppUrl() {
  return (process.env.APP_URL
    || process.env.NEXT_PUBLIC_APP_URL
    || process.env.BETTER_AUTH_URL
    || "http://localhost:3000").replace(/\/+$/, "");
}

export function buildWelcomeEmail(input: WelcomeEmailInput): WelcomeEmailContent {
  const rawName = input.name.trim() || "Learner";
  const rawStudentCode = input.studentCode.trim() || "PLA-0000-0000";
  const appUrl = (input.appUrl || defaultAppUrl()).replace(/\/+$/, "");
  const name = escapeHtml(rawName);
  const studentCode = escapeHtml(rawStudentCode);
  const dashboardUrl = escapeHtml(`${appUrl}/dashboard`);
  const roadmapUrl = escapeHtml(`${appUrl}/roadmap`);
  const verifyUrl = escapeHtml(`${appUrl}/verify`);

  const bodySectionStyle = "padding-left:36px; padding-right:36px; background-color:#09090B; border-left:1px solid #27272A; border-right:1px solid #27272A;";

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="dark light" />
  <meta name="supported-color-schemes" content="dark light" />
  <title>Welcome to PL Academy</title>
  <style>
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0; padding: 0; width: 100% !important; background-color: #09090B; }
    @media screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .px { padding-left: 20px !important; padding-right: 20px !important; }
      .stack { display: block !important; width: 100% !important; padding-left: 0 !important; padding-right: 0 !important; padding-bottom: 14px !important; }
      .cta-button { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box; }
      .student-code { font-size: 22px !important; letter-spacing: 1px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#09090B; color:#F4F4F5; font-family:Arial, Helvetica, sans-serif;">
  <div style="display:none; font-size:1px; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden; mso-hide:all;">
    Welcome to PL Academy — your official Student ID is ${studentCode}. Your evening classroom is ready.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; background-color:#09090B;">
    <tr>
      <td align="center" style="padding:28px 12px;">
        <table role="presentation" class="email-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px; background-color:#09090B;">
          <tr>
            <td height="4" style="height:4px; font-size:0; line-height:0; background-color:#10B981; border-radius:16px 16px 0 0;">&nbsp;</td>
          </tr>
          <tr>
            <td class="px" style="padding:28px 36px 24px 36px; background-color:#111113; border:1px solid #27272A; border-bottom:0; border-radius:16px 16px 0 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="58" valign="middle" style="width:58px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="48" height="52" align="center" valign="middle" style="width:48px; height:52px; background-color:#0B1F16; border:2px solid #10B981; border-radius:12px; font-family:Georgia, 'Times New Roman', serif; font-size:22px; font-weight:bold; color:#10B981; letter-spacing:-1px;">PL</td>
                      </tr>
                    </table>
                  </td>
                  <td valign="middle" style="padding-left:14px;">
                    <div style="font-family:Georgia, 'Times New Roman', serif; font-size:26px; line-height:1.1; color:#FAFAFA; letter-spacing:0.04em;">PL ACADEMY</div>
                    <div style="font-family:Arial, Helvetica, sans-serif; font-size:10px; line-height:1.7; letter-spacing:2.4px; color:#10B981; font-weight:bold; text-transform:uppercase;">Problem Lab · Professional Education</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="px" style="${bodySectionStyle} padding-top:30px; padding-bottom:16px;">
              <p style="margin:0 0 14px; font-size:16px; line-height:1.65; color:#F4F4F5; font-weight:bold;">Hello ${name},</p>
              <p style="margin:0 0 14px; font-size:15px; line-height:1.7; color:#D4D4D8;">Welcome to <strong style="color:#FAFAFA;">PL Academy</strong>! Your distraction-free evening classroom is ready — deep classes, a calm pace with rest days, and verifiable mastery in Science, Business, and Art.</p>
              <p style="margin:0; font-size:15px; line-height:1.7; color:#A1A1AA;">Your learner profile has been created with the official credentials below.</p>
            </td>
          </tr>
          <tr>
            <td class="px" style="${bodySectionStyle} padding-top:4px; padding-bottom:22px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; background-color:#0F241B; border:1px solid #14532D; border-left:4px solid #10B981; border-radius:12px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:10px; line-height:1.5; letter-spacing:1.8px; text-transform:uppercase; color:#6EE7B7; font-weight:bold;">Official Student ID</div>
                    <div class="student-code" style="font-family:Consolas, Monaco, 'Courier New', monospace; font-size:26px; line-height:1.3; font-weight:bold; letter-spacing:2px; color:#10B981; padding:8px 0 6px;">${studentCode}</div>
                    <div style="font-size:12px; line-height:1.6; color:#A1A1AA;">Keep for official verification &amp; coursework records</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="px" style="${bodySectionStyle} padding-top:2px; padding-bottom:20px;">
              <div style="font-size:11px; line-height:1.5; letter-spacing:1.6px; text-transform:uppercase; color:#F59E0B; font-weight:bold; padding-bottom:10px;">Your First Three Steps</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%; background-color:#111113; border:1px solid #27272A; border-radius:14px;">
                <tr>
                  <td width="46" valign="top" style="width:46px; padding:18px 0 14px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28" height="28" align="center" valign="middle" style="width:28px; height:28px; background-color:#14532D; border:1px solid #10B981; border-radius:14px; font-size:12px; font-weight:bold; color:#D1FAE5;">1</td></tr></table>
                  </td>
                  <td valign="top" style="padding:18px 18px 14px 8px; border-bottom:1px solid #27272A;">
                    <div style="font-size:14px; line-height:1.5; font-weight:bold; color:#FAFAFA;">3-Course Focus Cap</div>
                    <div style="margin-top:4px; font-size:13px; line-height:1.65; color:#A1A1AA;">Enroll in up to 3 active courses across Science, Business, or Art without clutter.</div>
                  </td>
                </tr>
                <tr>
                  <td width="46" valign="top" style="width:46px; padding:16px 0 14px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28" height="28" align="center" valign="middle" style="width:28px; height:28px; background-color:#14532D; border:1px solid #10B981; border-radius:14px; font-size:12px; font-weight:bold; color:#D1FAE5;">2</td></tr></table>
                  </td>
                  <td valign="top" style="padding:16px 18px 14px 8px; border-bottom:1px solid #27272A;">
                    <div style="font-size:14px; line-height:1.5; font-weight:bold; color:#FAFAFA;">Calm 9:00 PM Rhythm</div>
                    <div style="margin-top:4px; font-size:13px; line-height:1.65; color:#A1A1AA;">Your first class is open now. The next ones open at 9:00 PM your time (or 2–3 hours early for 20 Gems), five evenings in a row, then two rest days.</div>
                  </td>
                </tr>
                <tr>
                  <td width="46" valign="top" style="width:46px; padding:16px 0 18px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="28" height="28" align="center" valign="middle" style="width:28px; height:28px; background-color:#14532D; border:1px solid #F59E0B; border-radius:14px; font-size:12px; font-weight:bold; color:#FEF3C7;">3</td></tr></table>
                  </td>
                  <td valign="top" style="padding:16px 18px 18px 8px;">
                    <div style="font-size:14px; line-height:1.5; font-weight:bold; color:#FAFAFA;">Verified Credentials</div>
                    <div style="margin-top:4px; font-size:13px; line-height:1.65; color:#A1A1AA;">Pass 90% inline quizzes, earn the Admin-verified Hands-On Experience Badge, and graduate with a Tracking-Numbered MIT-style certificate.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="px" align="center" style="${bodySectionStyle} padding-top:8px; padding-bottom:8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" bgcolor="#14532D" style="border-radius:10px; background-color:#14532D; border:1px solid #10B981; mso-padding-alt:14px 28px;">
                    <a class="cta-button" href="${dashboardUrl}" style="display:inline-block; padding:14px 28px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:1.4; font-weight:bold; color:#FFFFFF; text-decoration:none; letter-spacing:0.2px;">Open Learner Portal →</a>
                  </td>
                </tr>
              </table>
              <p style="margin:16px 0 0; font-size:13px; line-height:1.7; color:#A1A1AA;">
                <a href="${roadmapUrl}" style="color:#10B981; text-decoration:underline;">Explore course roadmaps</a>
                <span style="color:#52525B;">&nbsp;·&nbsp;</span>
                <a href="${verifyUrl}" style="color:#F59E0B; text-decoration:underline;">Verify a certificate</a>
              </p>
            </td>
          </tr>
          <tr>
            <td class="px" style="${bodySectionStyle} padding-top:22px; padding-bottom:26px;">
              <p style="margin:0 0 16px; font-size:14px; line-height:1.7; color:#D4D4D8;">With you through every evening class,</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="stack" width="50%" valign="top" style="width:50%; padding:0 12px 0 0;">
                    <div style="font-family:Georgia, 'Times New Roman', serif; font-size:18px; line-height:1.3; font-style:italic; color:#FAFAFA;">Professor YT</div>
                    <div style="margin-top:3px; font-size:12px; line-height:1.5; color:#10B981;">Curated Lecture Faculty</div>
                  </td>
                  <td class="stack" width="50%" valign="top" style="width:50%; padding:0 0 0 12px;">
                    <div style="font-family:Georgia, 'Times New Roman', serif; font-size:18px; line-height:1.3; font-style:italic; color:#FAFAFA;">Professor Tou</div>
                    <div style="margin-top:3px; font-size:12px; line-height:1.5; color:#F59E0B;">AI Academic Mentor</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="px" align="center" style="padding:18px 36px 28px 36px; background-color:#111113; border:1px solid #27272A; border-top:0; border-radius:0 0 16px 16px;">
              <div style="font-size:11px; line-height:1.5; letter-spacing:1.6px; color:#10B981; text-transform:uppercase; font-weight:bold;">PL Academy</div>
              <div style="margin-top:5px; font-size:11px; line-height:1.7; color:#71717A;">Problem Lab · Professional Education<br />Questions? Reply to this email and Professor Tou will guide you.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    "PL ACADEMY",
    "PROBLEM LAB · PROFESSIONAL EDUCATION",
    "",
    `Hello ${rawName},`,
    "",
    "Welcome to PL Academy! Your distraction-free evening classroom is ready — deep classes, a calm pace with rest days, and verifiable mastery in Science, Business, and Art.",
    "",
    "YOUR OFFICIAL STUDENT ID",
    rawStudentCode,
    "Keep for official verification & coursework records.",
    "",
    "YOUR FIRST THREE STEPS",
    "1. 3-Course Focus Cap — Enroll in up to 3 active courses across Science, Business, or Art without clutter.",
    "2. Calm 9:00 PM Rhythm — Your first class is open now. The next ones open at 9:00 PM your time (or 2–3 hours early for 20 Gems), five evenings in a row, then two rest days.",
    "3. Verified Credentials — Pass 90% inline quizzes, earn the Admin-verified Hands-On Experience Badge, and graduate with a Tracking-Numbered MIT-style certificate.",
    "",
    `Open Learner Portal: ${appUrl}/dashboard`,
    `Explore course roadmaps: ${appUrl}/roadmap`,
    `Verify a certificate: ${appUrl}/verify`,
    "",
    "With you through every evening class,",
    "Professor YT — Curated Lecture Faculty",
    "Professor Tou — AI Academic Mentor",
    "",
    "PL Academy · Problem Lab · Professional Education",
  ].join("\n");

  return { subject: "Welcome to PL Academy", html, text };
}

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

  const email = buildWelcomeEmail({
    name: learner.name,
    studentCode: learner.studentCode,
  });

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
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}.`);
  await db.update(user).set({ welcomeEmailSentAt: new Date() }).where(pending);
}
