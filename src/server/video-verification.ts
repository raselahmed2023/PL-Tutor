/** An allow-list limits access even when it contains no entries. An empty block-list is unrestricted. */
export function hasRegionLimits(restriction: unknown) {
  if (restriction == null) return false;
  if (typeof restriction !== "object" || Array.isArray(restriction)) return true;
  if ("allowed" in restriction) return true;
  return "blocked" in restriction && (!Array.isArray(restriction.blocked) || restriction.blocked.length > 0);
}

function language(value: string) {
  const primary = value.trim().toLowerCase().split(/[-_]/)[0];
  if (["bn","bangla","bengali"].includes(primary)) return "bn";
  if (["hi","hindi"].includes(primary)) return "hi";
  if (["en","english"].includes(primary)) return "en";
}

/** A reviewer can supply missing audio metadata, but cannot override a conflicting audio track. */
export function matchesTeachingAudio(defaultAudioLanguage: unknown, approved: unknown) {
  const expected = typeof approved === "string" && language(approved);
  if (!expected) return false;
  if (defaultAudioLanguage == null || defaultAudioLanguage === "") return true;
  return typeof defaultAudioLanguage === "string" && expected === language(defaultAudioLanguage);
}

/** An editorial proposal can name the language of an untagged video. Without a reason, or against a conflicting tag, it stays unconfirmed. */
export function withReviewedLanguage<T extends { defaultAudioLanguage?: string; language: string; languageConfirmed: boolean }>(
  video: T, reviewed: { language?: string; languageNote?: string },
): T & { languageNote?: string } {
  if (!reviewed.language) return video;
  const { language, languageNote } = reviewed;
  return { ...video, language, languageNote,
    languageConfirmed: !!languageNote?.trim() && matchesTeachingAudio(video.defaultAudioLanguage, language) };
}

export function distinctSegment(
  start: number, end: number, otherStart: number, otherEnd: number, reason: unknown,
) {
  return typeof reason === "string" && !!reason.trim() &&
    [start,end,otherStart,otherEnd].every(n => Number.isSafeInteger(n) && n >= 0) &&
    start < end && otherStart < otherEnd && (end <= otherStart || start >= otherEnd);
}

export const MIN_CLASS_VIDEO_SECONDS = 360;
export const MAX_CLASS_VIDEO_SECONDS = 18000;
export const MAX_CLASS_VIDEO_COUNT = 2;

export function isWithinEducationalDuration(durationSeconds: number) {
  return Number.isSafeInteger(durationSeconds)
    && durationSeconds >= MIN_CLASS_VIDEO_SECONDS
    && durationSeconds <= MAX_CLASS_VIDEO_SECONDS;
}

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
    && metadata.embeddable === true && metadata.privacyStatus === "public" && !hasRegionLimits(metadata.regionRestriction)
    && typeof metadata.verifiedAt === "string" && Number.isFinite(Date.parse(metadata.verifiedAt));
}
