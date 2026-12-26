import { and, eq, inArray } from "drizzle-orm";
import { courseRequests, db } from "@/db";
import { categories, requestModes } from "@/db/schema/domains";
import { getSession } from "@/server/auth-guards";
import { apiError } from "@/server/api-skeleton";
import { driveDocumentId } from "@/server/drive-link-parser";
import { checkLimit } from "@/server/api-limit";
import { isAcademyRequest } from "@/server/request-origin";

const OPEN_REQUESTS = 5;

function readText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text.length <= maxLength ? text : null;
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to request a course.");
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return apiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as JSON.");
  }
  if (!isAcademyRequest(request)) return apiError(403, "FORBIDDEN", "Use the academy request form.");
  const body = await request.json().catch(() => null);
  const title = readText(body?.title, 180);
  const category = categories.enum.find(value => value === body?.category);
  const inputMode = requestModes.enum.find(value => value === body?.input_mode);
  const preferredLanguage = readText(body?.preferred_language, 80);
  if (!title || !category || !inputMode || !preferredLanguage) {
    return apiError(400, "INVALID_REQUEST", "Enter a title, discipline, source and preferred language.");
  }
  const sourceDriveUrl = inputMode === "drive_link" ? readText(body.source_drive_url, 2048) : null;
  const rawOutline = inputMode === "outline" ? readText(body.raw_outline, 15000) : null;
  const goals = readText(body.goals, 3000);
  if (inputMode === "drive_link" && (!sourceDriveUrl || !driveDocumentId(sourceDriveUrl) || body.view_permission_confirmed !== true)) {
    return apiError(400, "INVALID_DRIVE_LINK", "Provide a Google Drive or Docs link and confirm that anyone with the link can view it.");
  }
  if ((inputMode === "outline" && !rawOutline) || (body.goals && !goals)) {
    return apiError(400, "INVALID_REQUEST", "Check the outline and learning goals.");
  }
  const limited = await checkLimit(session.user.id, "request");
  if (limited) return limited;
  const open = await db.$count(courseRequests, and(eq(courseRequests.userId, session.user.id), inArray(courseRequests.status, ["pending", "generating"])));
  if (open >= OPEN_REQUESTS) {
    return apiError(409, "REQUEST_LIMIT", `You already have ${OPEN_REQUESTS} open requests. Wait until one is reviewed before you send another.`);
  }
  const [created] = await db.insert(courseRequests).values({
    userId: session.user.id, title, category, preferredLanguage, inputMode, sourceDriveUrl, rawOutline, goals,
    viewPermissionConfirmed: inputMode === "drive_link", enableDualTrack: body.enable_dual_track === true,
  }).returning({ id: courseRequests.id, status: courseRequests.status });
  return Response.json(created, { status: 201 });
}
