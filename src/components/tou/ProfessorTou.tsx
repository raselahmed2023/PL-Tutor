"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { WorkspaceItem } from "@/components/workspace/types";
import { useByokConfig } from "@/hooks/useByokConfig";
import { useTouEphemeralChat } from "@/hooks/useTouEphemeralChat";
import { connectVoice } from "./live-voice";
import type { TouMessage } from "./types";
import styles from "./tou.module.css";

const modes = {
  doubt: "Ask a question", explain: "Explain a concept", socratic: "Socratic hints",
  assignment: "Assignment guidance", roleplay: "Interview or thesis defense", career: "Career preparation",
};

export function ProfessorTou({ course, item }: { course: string; item: WorkspaceItem }) {
  const byok = useByokConfig();
  const { messages, setMessages } = useTouEphemeralChat();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(item.itemType === "mock_interview" ? "roleplay" : item.assignment ? "assignment" : "doubt");
  const [selection, setSelection] = useState("");
  const provider = selection || byok.config?.provider || "gemini";
  const [voice, setVoice] = useState<"off" | "connecting" | "ready">("off");
  const [muted, setMuted] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);
  const call = useRef<ReturnType<typeof connectVoice> | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    function stop() {
      current.current?.abort();
      call.current?.stop();
    }
    // Another tab gets the microphone back, but a written answer keeps coming.
    function visibility() { if (document.hidden) call.current?.stop(); }
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", visibility);
      stop();
    };
  }, []);

  useEffect(() => {
    if (open) question.current?.focus();
  }, [open]);

  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [messages]);

  if (!item.unlocked || item.itemType === "quiz") return null;

  function close() {
    call.current?.stop();
    setOpen(false);
    launcher.current?.focus();
  }

  function request(body: object): RequestInit {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (byok.config?.provider === provider) {
      headers.set("X-User-AI-Provider", provider);
      headers.set("X-User-AI-Key", byok.config.key);
    }
    return { method: "POST", headers, body: JSON.stringify({ mode, provider, lesson: item.id, ...body }) };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const content = text.trim();
    if (!content || current.current || voice !== "off") return;
    const controller = new AbortController();
    current.current = controller;
    const prompt: TouMessage[] = [...messages.slice(-18), { role: "user", content }];
    setBusy(true);
    setError("");
    setMessages(prompt);
    setText("");
    try {
      const response = await fetch("/api/tou/chat", {
        ...request({ messages: prompt.map(message => ({ ...message, content: message.content.slice(0,4000) })) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error?.message || "The mentor is unavailable.");
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let answer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (controller.signal.aborted) return;
        answer += chunk.value;
        setMessages([...prompt, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) throw new Error("No response was received. Please try again.");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setMessages(messages);
        setError(cause instanceof Error ? cause.message : "Check your connection and try again.");
        setText(content);
      }
    } finally {
      current.current = null;
      setBusy(false);
    }
  }

  function startVoice() {
    if (provider !== "gemini" || busy || voice !== "off") return;
    setError("");
    setMuted(false);
    setVoice("connecting");
    call.current = connectVoice(request({}), (state, message) => {
      setVoice(state === "ready" ? "ready" : "off");
      if (message) setError(message);
    });
  }

  return <div className={styles.anchor}>
    <button type="button" ref={launcher} className={styles.launch} aria-expanded={open}
      aria-controls="tou-panel" onClick={() => open ? close() : setOpen(true)}>
      {open ? "Close mentor" : "Ask Professor Tou"}
    </button>
    {open && <aside id="tou-panel" className={styles.panel} aria-label="Professor Tou"
      onKeyDown={event => { if (event.key === "Escape") close(); }}>
      <header>
        <strong>Professor Tou</strong>
        <button type="button" onClick={close} aria-label="Close Professor Tou">✕</button>
      </header>
      <p className={styles.lesson}>{course} · {item.title}</p>
      <div className={styles.options}>
        <label>Mode<select value={mode} disabled={busy || voice !== "off"} onChange={event => setMode(event.target.value)}>
          {Object.entries(modes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Provider<select value={provider} disabled={busy || voice !== "off"} onChange={event => {
          setSelection(event.target.value); setMessages([]); setError("");
        }}>
          <option value="gemini">Gemini</option><option value="anthropic">Anthropic</option>
          <option value="openai">OpenAI</option><option value="auto">Academy fallback</option>
        </select></label>
      </div>
      <p className={styles.hint}>{provider === "auto" ? "Allow Gemini, Anthropic and OpenAI in that order." :
        byok.config?.provider === provider ? "Using your tab’s private key." : "Using academy access. Add a key in profile settings."}
        {" "}Your lesson context and questions go to the selected provider. Chat clears within one hour.</p>
      <div ref={history} className={styles.history} role="log" aria-live="polite">
        {messages.map((message, index) => <p key={index}><b>{message.role === "user" ? "You" : "Professor Tou"}</b>{message.content}</p>)}
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {voice === "off" ? <>
        <form onSubmit={submit}>
          <textarea ref={question} aria-label="Ask about this lesson" placeholder="Ask about this lesson…" maxLength={4000}
            required rows={2} disabled={busy} value={text} onChange={event => setText(event.target.value)} />
          <footer>
            <button type="button" disabled={busy || !messages.length} onClick={() => { setMessages([]); setError(""); }}>Clear chat</button>
            {provider === "gemini" && <button type="button" disabled={busy} onClick={startVoice}>Start Gemini voice</button>}
            <button type="submit" disabled={busy || !text.trim()}>{busy ? "Thinking…" : "Send"}</button>
          </footer>
        </form>
      </> : <footer>
        <span role="status">{voice === "connecting" ? "Connecting…" : muted ? "Muted" : "Mic on"}</span>
        <button type="button" disabled={voice !== "ready"} onClick={() => {
          call.current?.setMuted(!muted); setMuted(!muted);
        }}>{muted ? "Unmute" : "Mute"}</button>
        <button type="button" onClick={() => call.current?.stop()}>End session</button>
      </footer>}
    </aside>}
  </div>;
}
