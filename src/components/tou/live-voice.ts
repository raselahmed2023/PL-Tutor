import type { Session } from "@google/genai";

export function decodePcm(base64: string) {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const samples = new Float32Array(Math.floor(bytes.length / 2));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  return samples;
}

export function connectVoice(request: RequestInit, status: (state: "ready" | "closed", error?: string) => void) {
  const abort = new AbortController();
  let stream: MediaStream | undefined;
  let audio: AudioContext | undefined;
  let worklet: AudioWorkletNode | undefined;
  let session: Session | undefined;
  let nextTime = 0;
  let muted = false;
  const playing = new Set<AudioBufferSourceNode>();

  function interrupt() {
    for (const source of playing) source.stop();
    playing.clear();
    nextTime = 0;
  }

  function play(data: string) {
    if (!audio || abort.signal.aborted) return;
    const samples = decodePcm(data);
    if (!samples.length) return;
    const buffer = audio.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(samples, 0);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.onended = () => playing.delete(source);
    playing.add(source);
    nextTime = Math.max(nextTime, audio.currentTime);
    source.start(nextTime);
    nextTime += buffer.duration;
  }

  const timeout = window.setTimeout(() => stop("Voice connection timed out."), 45000);
  function stop(error?: string) {
    if (abort.signal.aborted) return;
    abort.abort();
    window.clearTimeout(timeout);
    worklet?.disconnect();
    stream?.getTracks().forEach(track => track.stop());
    interrupt();
    void audio?.close();
    session?.close();
    status("closed", error);
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      stop("Voice requires HTTPS and a browser with microphone and Web Audio support.");
      return;
    }
    audio = new AudioContext();
    await audio.resume();
    if (abort.signal.aborted) return;
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } });
    if (abort.signal.aborted) { stream.getTracks().forEach(track => track.stop()); return; }
    stream.getAudioTracks().forEach(track => { track.onended = () => stop("Microphone disconnected."); });
    const [{ GoogleGenAI, Modality }, response] = await Promise.all([
      import("@google/genai"),
      fetch("/api/tou/voice/token", { ...request, signal: abort.signal }),
      audio.audioWorklet.addModule("/audio/tou-pcm.js"),
    ]);
    const data = await response.json();
    if (!response.ok) { stop(data.error?.message || "Voice is unavailable."); return; }
    if (abort.signal.aborted) return;
    const client = new GoogleGenAI({ apiKey: data.token, httpOptions: { apiVersion: data.apiVersion } });
    session = await client.live.connect({
      model: data.model, config: { responseModalities: [Modality.AUDIO] },
      callbacks: {
        onmessage(message) {
          if (message.serverContent?.interrupted) interrupt();
          for (const part of message.serverContent?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/pcm")) play(part.inlineData.data);
          }
        },
        onclose: () => stop("The voice session ended."),
        onerror: () => stop("Voice connection interrupted. Please reconnect."),
      },
    });
    if (abort.signal.aborted) { session.close(); return; }
    const source = audio.createMediaStreamSource(stream);
    worklet = new AudioWorkletNode(audio, "tou-pcm");
    const silent = audio.createGain();
    silent.gain.value = 0;
    source.connect(worklet).connect(silent).connect(audio.destination);
    const mimeType = "audio/pcm;rate=" + audio.sampleRate;
    worklet.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      if (muted || abort.signal.aborted) return;
      const bytes = new Uint8Array(data);
      const encoded = btoa(String.fromCharCode(...bytes));
      session?.sendRealtimeInput({ audio: { data: encoded, mimeType } });
    };
    window.clearTimeout(timeout);
    status("ready");
  }

  void start().catch(error => stop(error instanceof DOMException && error.name === "NotAllowedError"
    ? "Microphone permission denied. Allow access or use text chat."
    : "Voice could not start. Check microphone access and the Gemini configuration."));
  return {
    stop,
    setMuted(value: boolean) {
      muted = value;
      stream?.getAudioTracks().forEach(track => { track.enabled = !muted; });
      if (muted) session?.sendRealtimeInput({ audioStreamEnd: true });
    },
  };
}
