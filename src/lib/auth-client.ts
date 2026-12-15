"use client";

import { createAuthClient } from "better-auth/react";
import { clearByok } from "@/hooks/useByokConfig";

export const authClient = createAuthClient({
  fetchOptions: {
    onRequest({ url }) {
      if (new URL(url, window.location.origin).pathname.endsWith("/sign-out")) {
        clearByok();
        try { localStorage.setItem("pl:logout", String(Date.now())); } catch { /* Storage unavailable. */ }
      }
    },
  },
});
