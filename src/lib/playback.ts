export type PlaybackEvent = {
  videoId: string;
  youtubeVideoId: string;
  event: "start" | "tick" | "pause" | "ended";
  position: number;
  rate: number;
};

export type Playback = {
  current: string;
  youtubeVideoId: string;
  playing: boolean;
  lastAt: number;
  rate: number;
  studySeconds: number;
  positions: Record<string, { position: number; watched: number }>;
};

export type VideoSource = {
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
  startSeconds?: number;
  endSeconds?: number;
};

export function videoKey(videoId: string, youtubeVideoId: string) {
  return videoId + ":" + youtubeVideoId;
}

export function clipBounds(video: VideoSource) {
  const start = video.startSeconds ?? 0;
  const end = video.endSeconds ?? start + video.durationSeconds;
  return { start, end };
}

export function isPlaybackEvent(value: unknown): value is PlaybackEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return typeof e.videoId === "string" && e.videoId.length > 0 && e.videoId.length <= 128
    && typeof e.youtubeVideoId === "string" && /^[\w-]{11}$/.test(e.youtubeVideoId)
    && (e.event === "start" || e.event === "tick" || e.event === "pause" || e.event === "ended")
    && typeof e.position === "number" && Number.isFinite(e.position) && e.position >= 0
    && typeof e.rate === "number" && Number.isFinite(e.rate) && e.rate >= 0.25 && e.rate <= 2.5;
}

/** Record elapsed media and wall time separately. A seek or stale heartbeat only moves the resume marker. */
export function recordPlayback(previous: Playback | null, event: PlaybackEvent, source: VideoSource, now: number): Playback {
  const key = videoKey(event.videoId, event.youtubeVideoId);
  const { start, end } = clipBounds(source);
  const position = Math.max(start, Math.min(event.position, end));
  const saved = previous?.positions[key];
  let media = 0;
  let study = 0;
  if (event.event !== "start" && previous?.playing && previous.current === event.videoId
      && previous.youtubeVideoId === event.youtubeVideoId && saved) {
    const elapsed = (now - previous.lastAt) / 1000;
    const advance = position - saved.position;
    if (elapsed > 0 && elapsed <= 45 && advance > 0 && advance <= elapsed * previous.rate + 1) {
      media = Math.min(advance, elapsed * previous.rate);
      study = media / previous.rate;
    }
  }
  return {
    current: event.videoId, youtubeVideoId: event.youtubeVideoId, lastAt: now,
    rate: event.rate, playing: event.event === "start" || event.event === "tick",
    studySeconds: (previous?.studySeconds ?? 0) + study,
    positions: {
      ...previous?.positions,
      [key]: { position, watched: Math.min(end - start, (saved?.watched ?? 0) + media) },
    },
  };
}

export function hasPlayedEveryChapter(playback: Playback | null, chapters: {id: string; youtubeVideoId: string; backups: VideoSource[]}[]) {
  return chapters.length > 0 && chapters.every(chapter => [chapter, ...chapter.backups].some(source =>
    (playback?.positions[videoKey(chapter.id, source.youtubeVideoId)]?.watched ?? 0) > 0));
}

export function clockLabel(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = String(Math.floor(whole / 60) % 60).padStart(2, "0");
  const hours = Math.floor(whole / 3600);
  return (hours ? hours + ":" : "") + minutes + ":" + String(whole % 60).padStart(2, "0");
}
