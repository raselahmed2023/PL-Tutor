"use client";
import { useEffect, useState } from "react";
import type { TouMessage } from "@/components/tou/types";

const hour = 60 * 60 * 1000;

export function useTouEphemeralChat() {
  const [messages, setMessages] = useState<TouMessage[]>([]);
  const active = messages.length > 0;
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setMessages([]), hour);
    return () => window.clearTimeout(timer);
  }, [active]);
  return { messages, setMessages };
}
