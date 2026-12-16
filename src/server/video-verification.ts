/** A stored verification is only valid for the exact video that was checked. */
export function hasVerifiedVideo(
  metadata: Record<string, unknown> | null | undefined,
  videoId: string,
  title: string,
  durationSeconds: number,
) {
  return !!metadata && /^[\w-]{11}$/.test(videoId) && metadata.videoId === videoId
    && !!title.trim() && metadata.title === title && Number.isSafeInteger(durationSeconds) && durationSeconds > 0
    && metadata.durationSeconds === durationSeconds && metadata.available === true
    && metadata.embeddable === true && metadata.privacyStatus === "public"
    && typeof metadata.verifiedAt === "string" && Number.isFinite(Date.parse(metadata.verifiedAt));
}
