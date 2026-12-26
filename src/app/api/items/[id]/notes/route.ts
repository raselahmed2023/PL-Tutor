import { and, asc, eq } from "drizzle-orm";
import { db, lessonNotes } from "@/db";
import { checkLimit } from "@/server/api-limit";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { canAccessStudyTools } from "@/server/workspace";

const NOTES_PER_LESSON = 200;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to view your notes.");
  const { id } = await params;
  if (!(await canAccessStudyTools(session.user.id, id).catch(() => null))) {
    return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");
  }

  const notes = await db.select({
    id: lessonNotes.id,
    videoTimestamp: lessonNotes.videoTimestamp,
    content: lessonNotes.content,
    createdAt: lessonNotes.createdAt,
  }).from(lessonNotes).where(and(
    eq(lessonNotes.userId, session.user.id),
    eq(lessonNotes.moduleItemId, id),
  )).orderBy(asc(lessonNotes.createdAt), asc(lessonNotes.id));

  return Response.json({
    notes: notes.map((note) => ({
      id: note.id,
      video_timestamp: note.videoTimestamp,
      content: note.content,
      created_at: note.createdAt,
    })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to keep notes.");
  const { id } = await params;
  const body = await request.json().catch(() => null);

  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const timestamp = typeof body?.video_timestamp === "string" ? body.video_timestamp.trim() : "00:00";
  if (!content || content.length > 5000) return apiError(400, "INVALID_NOTE", "Write a note between 1 and 5000 characters.");
  if (!timestamp || timestamp.length > 32) return apiError(400, "INVALID_TIMESTAMP", "Provide a short video timestamp.");

  if (!(await canAccessStudyTools(session.user.id, id).catch(() => null))) {
    return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");
  }

  const limited = await checkLimit(session.user.id, "note");
  if (limited) return limited;

  try {
    const saved = await db.$count(lessonNotes, and(eq(lessonNotes.userId, session.user.id), eq(lessonNotes.moduleItemId, id)));
    if (saved >= NOTES_PER_LESSON) {
      return apiError(409, "NOTE_LIMIT", `This lesson already has ${NOTES_PER_LESSON} notes. Delete one before you add another.`);
    }
    const [note] = await db.insert(lessonNotes).values({
      userId: session.user.id,
      moduleItemId: id,
      videoTimestamp: timestamp,
      content,
    }).returning({
      id: lessonNotes.id,
      videoTimestamp: lessonNotes.videoTimestamp,
      content: lessonNotes.content,
      createdAt: lessonNotes.createdAt,
    });
    return Response.json({
      id: note.id,
      video_timestamp: note.videoTimestamp,
      content: note.content,
      created_at: note.createdAt,
    }, { status: 201 });
  } catch {
    return apiError(503, "NOTE_UNAVAILABLE", "Your note could not be saved. Please try again.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to manage your notes.");
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const noteId = typeof body?.note_id === "string" ? body.note_id : null;
  if (!noteId) return apiError(400, "INVALID_NOTE", "Identify the note to delete.");

  const [deleted] = await db.delete(lessonNotes).where(and(
    eq(lessonNotes.id, noteId),
    eq(lessonNotes.userId, session.user.id),
    eq(lessonNotes.moduleItemId, id),
  )).returning({ id: lessonNotes.id });
  if (!deleted) return apiError(404, "NOTE_NOT_FOUND", "That note could not be found.");
  return new Response(null, { status: 204 });
}
