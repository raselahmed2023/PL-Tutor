"use client";
import { useEffect, useState } from "react";
import type { TouMessage } from "@/components/tou/types";

const hour = 60 * 60 * 1000;

export function useTouEphemeralChat() {
  const [messages, setMessages] = useState<TouMessage[]>([]);
  useEffect(() => {
    if (!messages.length) return;
    const timer = window.setTimeout(() => setMessages([]), hour);
    return () => window.clearTimeout(timer);
  }, [messages]);
  return { messages, setMessages };
}
