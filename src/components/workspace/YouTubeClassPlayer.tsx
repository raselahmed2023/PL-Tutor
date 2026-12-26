"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { clipBounds, clockLabel, isUnplayable, videoKey, type Playback, type PlaybackEvent } from "@/lib/playback";
import { partLabel } from "@/lib/class-parts";
import type { WorkspaceItem } from "./types";
import styles from "./workspace.module.css";

type Player = {
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  setPlaybackRate(rate: number): void;
  seekTo(seconds: number, allowSeekAhead?: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(volume: number): void;
  getVolume(): number;
  getPlayerState(): number;
  playVideo(): void;
  pauseVideo(): void;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
};
type YouTubeApi = { Player: new (element: HTMLElement, options: Record<string, unknown>) => Player };
type YouTubeWindow = Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };
type PlayerUiState = "loading" | "unstarted" | "cued" | "playing" | "paused" | "ended" | "buffering";

let api: Promise<YouTubeApi> | undefined;
function loadApi() {
  const host = window as YouTubeWindow;
  if (host.YT?.Player) return Promise.resolve(host.YT);
  if (api) return api;
  api = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const previous = host.onYouTubeIframeAPIReady;
    function failed() {
      window.clearTimeout(timeout);
      host.onYouTubeIframeAPIReady = previous;
      script.remove();
      api = undefined;
      reject(new Error("The YouTube player could not load. Check your network connection."));
    }
    const timeout = window.setTimeout(failed, 15000);
    host.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      host.onYouTubeIframeAPIReady = previous;
      if (host.YT?.Player) resolve(host.YT);
      else failed();
      previous?.();
    };
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = failed;
    document.head.appendChild(script);
  });
  return api;
}

function playerError(code: number) {
  if (code === 2) return "The video ID is invalid.";
  if (code === 100) return "The video was removed or is private.";
  if (code === 101 || code === 150) return "This video is unavailable for embedding or restricted in your region.";
  if (code === 153) return "YouTube could not verify the embedding site. Check browser privacy settings.";
  return "Playback failed. Check your connection or try a verified backup.";
}

type StoppedAt = Pick<Playback, "current" | "youtubeVideoId" | "lastAt"> & { positions: Record<string, { position: number }> };

/** Where each lesson was stopped in this browser tab. The page itself keeps the positions from when it was loaded. */
const stopped = new Map<string, StoppedAt>();

function remember(lesson: string, videoId: string, youtubeVideoId: string, position: number) {
  stopped.set(lesson, {
    current: videoId, youtubeVideoId, lastAt: Date.now(),
    positions: { ...stopped.get(lesson)?.positions, [videoKey(videoId, youtubeVideoId)]: { position } },
  });
}

function stoppedAt(lesson: string, saved: StoppedAt | null | undefined) {
  const here = stopped.get(lesson);
  if (!here || (saved && saved.lastAt > here.lastAt)) return saved;
  return { ...here, positions: { ...saved?.positions, ...here.positions } };
}

type PlayerProps = {
  item: WorkspaceItem;
  enrollmentId: string;
  maxPlaybackSpeed: number;
  onTimestamp: (value: string) => void;
  onComplete: () => Promise<void>;
  busy: boolean;
};

export function YouTubeClassPlayer({ item, enrollmentId, maxPlaybackSpeed, onTimestamp, onComplete, busy }: PlayerProps) {
  const lesson = enrollmentId + ":" + item.id;
  const [initial] = useState(() => stoppedAt(lesson, item.progress?.playback));
  const [index, setIndex] = useState(() => Math.max(0, item.videos.findIndex(v => v.id === initial?.current)));
  const [choice, choose] = useState(() => initial?.youtubeVideoId ?? "");
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [report, setReport] = useState("");
  const [savingError, setSavingError] = useState(false);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [playerState, setPlayerState] = useState<PlayerUiState>("loading");
  const [rates, setRates] = useState<number[]>([]);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const active = useRef(false);
  const autoplay = useRef(false);
  const queue = useRef(Promise.resolve());
  const resume = useRef<Record<string, number>>({});
  const flush = useRef<(() => void) | null>(null);
  const pauseSync = useRef<(() => void) | null>(null);
  const clickTimer = useRef<number | null>(null);
  const chapter = item.videos[index] ?? item.videos[0];
  const sources = chapter ? [chapter, ...chapter.backups] : [];
  const selected = sources.find(v => v.youtubeVideoId === choice)
    ?? (chapter?.broken && chapter.backups.length ? chapter.backups[0] : chapter);
  const videoId = chapter?.id;
  const youtubeVideoId = selected?.youtubeVideoId;
  const { start, end } = selected ? clipBounds(selected) : { start: 0, end: 0 };
  const clipDuration = Math.max(1, end - start);
  const key = videoKey(videoId, youtubeVideoId);
  const savedPosition = initial?.positions[key]?.position ?? start;
  const itemId = item.id;
  const count = item.videos.length;
  const topicsOf = (video: { covers: number[] }) => video.covers.flatMap(n => item.topicBullets[n] ?? []);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(containerRef.current && document.fullscreenElement === containerRef.current));
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      if (clickTimer.current !== null) {
        window.clearTimeout(clickTimer.current);
        clickTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const host = mount.current;
    if (!host || !videoId || !youtubeVideoId) return;
    let disposed = false;
    let instance: Player | null = null;
    let ready = false;
    let lastSent = 0;
    let timeout = 0;
    const tick = (event?: PlaybackEvent["event"]) => {
      if (!ready || !instance) return;
      const current = instance.getCurrentTime();
      if (!Number.isFinite(current)) return;
      resume.current[key] = current;
      remember(lesson, videoId, youtubeVideoId, current);
      setPosition(current);
      onTimestamp("Video " + (index + 1) + " · " + clockLabel(current));
      if (!event) return;
      const playback: PlaybackEvent = {
        videoId, youtubeVideoId, position: current, event,
        rate: Math.min(maxPlaybackSpeed, instance.getPlaybackRate() || 1),
      };
      lastSent = Date.now();
      queue.current = queue.current.then(async () => {
        const response = await fetch("/api/items/" + itemId + "/progress", {
          method: "PATCH", keepalive: true, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playback, enrollment_id: enrollmentId }),
        });
        if (!disposed) setSavingError(!response.ok);
      }).catch(() => { if (!disposed) setSavingError(true); });
    };
    flush.current = () => { if (active.current) tick("tick"); };
    pauseSync.current = () => {
      if (active.current) {
        active.current = false;
        tick("pause");
      }
    };
    const onPageHide = () => { if (active.current) tick("pause"); };
    window.addEventListener("pagehide", onPageHide);
    const interval = window.setInterval(() => {
      if (active.current) tick(Date.now() - lastSent >= 15000 ? "tick" : undefined);
    }, 500);
    const selectedEnd = selected?.endSeconds;
    const videoTitle = selected?.title;
    async function initialize() {
      if (!/^[\w-]{11}$/.test(youtubeVideoId)) throw new Error(playerError(2));
      const YT = await loadApi();
      if (disposed || !host) return;
      const target = document.createElement("div");
      target.className = styles.ytMount;
      host.replaceChildren(target);
      setError("");
      setReport("");
      setStatus("Loading video…");
      setPlayerReady(false);
      setPlayerState("loading");
      setRates([]);
      setPlaying(false);
      const offset = resume.current[key] ?? savedPosition;
      const from = offset < end - 1 ? Math.max(start, Math.floor(offset)) : start;
      setPosition(from);
      onTimestamp("Video " + (index + 1) + " · " + clockLabel(from));
      timeout = window.setTimeout(() => {
        if (!disposed && !ready) setError("YouTube did not initialize. Check your network or retry.");
      }, 15000);
      instance = new YT.Player(target, {
        width: "100%",
        height: "100%",
        host: "https://www.youtube-nocookie.com",
        videoId: youtubeVideoId,
        playerVars: {
          controls: 0,
          rel: 0,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          playsinline: 1,
          origin: window.location.origin,
          start: from,
          ...(selectedEnd ? { end: selectedEnd } : {}),
        },
        events: {
          onReady: () => {
            if (disposed || !instance) return;
            ready = true;
            window.clearTimeout(timeout);
            player.current = instance;
            const iframe = instance.getIframe();
            iframe.title = videoTitle;
            iframe.style.pointerEvents = "none";
            const availableRates = instance.getAvailablePlaybackRates().filter(rate => rate <= maxPlaybackSpeed);
            setRates(availableRates.length ? availableRates : [1]);
            setSpeed(instance.getPlaybackRate());
            setMuted(instance.isMuted());
            setVolume(instance.getVolume());
            setPlayerReady(true);
            setPlayerState(instance.getPlayerState() === 5 ? "cued" : "unstarted");
            setStatus("");
            if (autoplay.current) {
              autoplay.current = false;
              setPlayerState("buffering");
              instance.playVideo();
            }
          },
          onAutoplayBlocked: () => {
            setPlaying(false);
            setPlayerState("paused");
            setStatus("Press play to continue the class.");
          },
          onStateChange: ({ data }: { data: number }) => {
            if (disposed || !ready) return;
            if (data === 1) {
              setPlayerState("playing");
              setPlaying(true);
              setStatus("");
              if (!active.current) {
                active.current = true;
                tick("start");
              }
            } else {
              if (data === 2) setPlayerState("paused");
              else if (data === 0) setPlayerState("ended");
              else if (data === 3) setPlayerState("buffering");
              else if (data === 5) setPlayerState("cued");
              else setPlayerState("unstarted");

              if (active.current) {
                active.current = false;
                setPlaying(false);
                tick(data === 0 ? "ended" : "pause");
              } else if (data !== 3) {
                setPlaying(false);
              }
            }
            if (data === 0 && index + 1 < count) {
              autoplay.current = true;
              choose("");
              setIndex(index + 1);
            }
          },
          onPlaybackRateChange: ({ data }: { data: number }) => {
            if (disposed || !instance) return;
            if (data > maxPlaybackSpeed) {
              instance.setPlaybackRate(Math.max(1, ...instance.getAvailablePlaybackRates().filter(rate => rate <= maxPlaybackSpeed)));
            } else {
              setSpeed(data);
              if (active.current) tick("tick");
            }
          },
          onError: ({ data }: { data: number }) => {
            if (disposed) return;
            active.current = false;
            setPlayerReady(false);
            setPlaying(false);
            setPlayerState("unstarted");
            setError(playerError(data));
          },
        },
      });
    }
    initialize().catch(reason => {
      if (!disposed) setError(reason instanceof Error ? reason.message : playerError(5));
    });
    return () => {
      disposed = true;
      if (active.current) tick("pause");
      active.current = false;
      player.current = null;
      flush.current = null;
      pauseSync.current = null;
      window.removeEventListener("pagehide", onPageHide);
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      instance?.destroy();
      host.replaceChildren();
    };
  }, [videoId, youtubeVideoId, key, itemId, index, count, savedPosition, start, end, selected?.endSeconds, selected?.title, maxPlaybackSpeed, onTimestamp, enrollmentId, lesson, retry]);

  function changeChapter(next: number) {
    autoplay.current = false;
    choose("");
    setIndex(next);
  }

  function handlePlayOrResume() {
    if (!player.current || !playerReady) return;
    if (playerState === "ended") {
      player.current.seekTo(start, true);
      setPosition(start);
    }
    player.current.playVideo();
  }

  function togglePlay() {
    if (!player.current || !playerReady) return;
    if (playing || playerState === "playing") {
      // Activate the opaque Obsidian Resume Overlay synchronously BEFORE calling pauseVideo()
      // so YouTube's native "More videos" shelf never flashes during the event delay.
      setPlayerState("paused");
      setPlaying(false);
      pauseSync.current?.();
      player.current.pauseVideo();
      return;
    }
    handlePlayOrResume();
  }

  function clearShieldClickTimer() {
    if (clickTimer.current !== null) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
  }

  function handleShieldClick(event: MouseEvent<HTMLButtonElement>) {
    clearShieldClickTimer();
    if (event.detail === 0) {
      togglePlay();
      return;
    }
    if (event.detail >= 2) return;
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = null;
      togglePlay();
    }, 180);
  }

  function handleShieldDoubleClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("button:not([data-yt-shield='true'])")) return;
    clearShieldClickTimer();
    void handleToggleFullscreen();
  }

  function handleSeek(nextRelativeSeconds: number) {
    const clamped = Math.max(0, Math.min(clipDuration, nextRelativeSeconds));
    const targetPos = start + clamped;
    setPosition(targetPos);
    resume.current[key] = targetPos;
    remember(lesson, videoId, youtubeVideoId, targetPos);
    onTimestamp("Video " + (index + 1) + " · " + clockLabel(targetPos));
    player.current?.seekTo(targetPos, true);
  }

  function handleToggleMute() {
    if (!player.current) return;
    if (muted) {
      player.current.unMute();
      const restored = volume > 0 ? volume : 80;
      player.current.setVolume(restored);
      setVolume(restored);
      setMuted(false);
    } else {
      player.current.mute();
      setMuted(true);
    }
  }

  function handleVolumeChange(nextVolume: number) {
    if (!player.current) return;
    const clamped = Math.max(0, Math.min(100, nextVolume));
    setVolume(clamped);
    player.current.setVolume(clamped);
    if (clamped === 0) {
      player.current.mute();
      setMuted(true);
    } else if (muted) {
      player.current.unMute();
      setMuted(false);
    }
  }

  async function handleToggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement === container) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments.
    }
  }

  async function flagVideo() {
    setReport("Reporting…");
    try {
      const result = await fetch("/api/items/" + itemId + "/report", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, youtubeVideoId }),
      });
      if (!result.ok) throw new Error();
      setReport("Reported for review.");
    } catch { setReport("Report failed. Please try again."); }
  }

  if (!chapter || !selected) return <p className={styles.lockNotice}>This lesson has no playable videos yet. The course team needs to review it.</p>;

  const relativePosition = Math.min(clipDuration, Math.max(0, Math.floor(position - start)));
  const showResumeOverlay =
    !error &&
    (playerState === "unstarted" ||
      playerState === "cued" ||
      playerState === "paused" ||
      playerState === "ended");
  const overlayBadgeText =
    playerState === "ended"
      ? "Session Complete"
      : playerState === "paused"
        ? "Class Paused"
        : "Ready to Watch";
  const overlayButtonText =
    playerState === "ended"
      ? "Replay Video"
      : playerState === "paused"
        ? "Resume Class"
        : "Play Class";

  return (
    <div className={styles.section}>
      <h3>{count > 1 ? `${partLabel(item.title, index + 1)} · ` : ""}{selected.title}</h3>
      {topicsOf(chapter).length > 0 && <p className="mt-1 text-sm">Covers: {topicsOf(chapter).join("; ")}</p>}
      {isUnplayable(chapter) ? <p role="status" className={styles.lockNotice}>
        This video is no longer on YouTube. The course team will add a new one.{" "}
        {count > 1 ? "You can finish the lesson with the other parts." : "You can finish this lesson as soon as it is here."}
      </p> : <>
      <div
        ref={containerRef}
        data-keep-dark="true"
        className={`mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#09090B] ${isFullscreen ? "flex h-full w-full flex-col justify-between" : ""}`}
      >
        <div className={`${styles.playerFrame} ${isFullscreen ? styles.playerFrameFullscreen : ""}`}>
          <div ref={mount} className={styles.ytMount} />

          <button
            type="button"
            data-yt-shield="true"
            aria-label={playing ? "Pause video (double-click for fullscreen)" : "Play video (double-click for fullscreen)"}
            className={styles.ytShield}
            onClick={handleShieldClick}
            onDoubleClick={handleShieldDoubleClick}
          />

          {showResumeOverlay && (
            <div
              className={styles.resumeOverlay}
              role="region"
              aria-label={
                playerState === "ended"
                  ? "Video ended overlay"
                  : playerState === "paused"
                    ? "Video paused overlay"
                    : "Video ready overlay"
              }
              onDoubleClick={handleShieldDoubleClick}
            >
              <span className="rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-emerald-300">
                {overlayBadgeText}
              </span>
              <p className="max-w-lg text-sm font-medium text-zinc-100 sm:text-base">{selected.title}</p>
              <p className="font-mono text-xs text-zinc-400">
                {clockLabel(relativePosition)} / {clockLabel(clipDuration)}
              </p>
              <button
                type="button"
                disabled={!playerReady}
                onClick={handlePlayOrResume}
                className="mt-1 inline-flex items-center gap-2 rounded-full border border-emerald-400/70 bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-emerald-950 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg viewBox="0 0 12 12" width="13" height="13" fill="currentColor" aria-hidden="true">
                  <path d="M3 2v8l7-4-7-4Z" />
                </svg>
                {overlayButtonText}
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 bg-[#111113] px-3 py-2.5">
          <div className="flex w-full min-w-0 items-center gap-2.5">
            <input
              type="range"
              min={0}
              max={clipDuration}
              step={1}
              value={relativePosition}
              disabled={!playerReady}
              aria-label="Seek video position"
              onChange={(event) => handleSeek(Number(event.target.value))}
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-300">
              {clockLabel(relativePosition)} / {clockLabel(clipDuration)}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={styles.button}
                disabled={!playerReady}
                onClick={togglePlay}
              >
                {playing ? "Pause" : playerState === "ended" ? "Replay" : "Play"}
              </button>

              {rates.length > 0 && (
                <select
                  aria-label="Playback speed"
                  className={styles.button}
                  value={speed}
                  disabled={!playerReady}
                  onChange={(event) => player.current?.setPlaybackRate(Number(event.target.value))}
                >
                  {rates.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select>
              )}

              <button
                type="button"
                className={styles.button}
                disabled={!playerReady}
                aria-label={muted ? "Unmute audio" : "Mute audio"}
                onClick={handleToggleMute}
              >
                {muted ? "Unmute" : "Mute"}
              </button>

              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={muted ? 0 : volume}
                disabled={!playerReady}
                aria-label="Volume"
                onChange={(event) => handleVolumeChange(Number(event.target.value))}
                className="h-1.5 w-20 cursor-pointer accent-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <button
              type="button"
              className={styles.button}
              onClick={() => void handleToggleFullscreen()}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            </button>
          </div>
        </div>
      </div>

      {error ? <p role="alert" className={styles.lockNotice}>{error}</p> : status && <p role="status" className="mt-2 text-xs text-zinc-400">{status}</p>}
      {savingError && <p role="alert" className={styles.lockNotice}>Playback progress could not be saved. Check your connection and resume playback.</p>}

      <div className="my-3 flex flex-wrap items-center gap-2">
        <button type="button" className={styles.button} onClick={() => setRetry(value => value + 1)}>Retry video</button>
        <button type="button" className={styles.button} onClick={() => void flagVideo()} disabled={report === "Reporting…" || report === "Reported for review."}>Report video</button>
        {report && <span role="status" className="text-sm">{report}</span>}
      </div>
      </>}

      {chapter.backups.length > 0 && <label className="block text-sm">Video source
        <select className={styles.source} value={youtubeVideoId} onChange={e => choose(e.target.value)}>
          {sources.map((source, i) => <option key={source.youtubeVideoId} value={source.youtubeVideoId}>{i ? "Verified backup" : "Original"} · {source.title}</option>)}
        </select>
      </label>}
      {count > 1 && <div className="mt-4 grid gap-2">
        <h3>Class parts</h3>
        {item.videos.map((entry, i) => <button type="button" key={entry.id} className={styles.itemButton} aria-current={index === i ? "true" : undefined} onClick={() => changeChapter(i)}>
          <span>{partLabel(item.title, i + 1)} · {topicsOf(entry).join("; ") || entry.title}</span>
          <span className="text-xs">{topicsOf(entry).length > 0 && `${entry.title} · `}{clockLabel(entry.durationSeconds)}</span>
        </button>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={styles.button} disabled={index <= 0} onClick={() => changeChapter(index - 1)}>Previous part</button>
          <button type="button" className={styles.button} disabled={index + 1 >= count} onClick={() => changeChapter(index + 1)}>Next part</button>
        </div>
      </div>}
      {!item.progress?.isCompleted && <button type="button" disabled={busy} className={styles.button + " mt-4"} onClick={async () => {
        flush.current?.();
        await queue.current;
        await onComplete();
      }}>Mark lesson complete</button>}
    </div>
  );
}