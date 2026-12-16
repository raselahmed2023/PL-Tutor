import { once } from "node:events";
import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { localDatabase } from "./local-postgres";

export async function fixtureServer(production: boolean, port = 3174) {
  const dir = mkdtempSync(join(tmpdir(),"pl-fixture-"));
  const database = await localDatabase(dir, port + 51000, false);
  const url = "http://127.0.0.1:" + port;
  const secret = randomBytes(32).toString("hex");
  // Next loads .env files in its own process. Keep service credentials out
  // and run server-side fetches (including the news page) offline in tests.
  const preload = join(dir, "local-only.cjs");
  const env = {
    ...process.env, BETTER_AUTH_URL:url, NEXT_PUBLIC_APP_URL:url, BETTER_AUTH_SECRET:secret,
    GOOGLE_CLIENT_ID:"fixture", GOOGLE_CLIENT_SECRET:"fixture", FACEBOOK_CLIENT_ID:"fixture", FACEBOOK_CLIENT_SECRET:"fixture",
    GITHUB_CLIENT_ID:"fixture", GITHUB_CLIENT_SECRET:"fixture", NEXT_TELEMETRY_DISABLED:"1", INNGEST_ENABLE_JOBS:"false",
    GOOGLE_GENERATIVE_AI_API_KEY:"", GEMINI_API_KEY:"", ANTHROPIC_API_KEY:"", OPENAI_API_KEY:"", RESEND_API_KEY:"",
    YOUTUBE_API_KEY:"", INNGEST_EVENT_KEY:"", INNGEST_SIGNING_KEY:"", ADMIN_EMAIL:"admin@example.invalid",
  };
  try {
    writeFileSync(preload, `
      const localFetch = globalThis.fetch;
      globalThis.fetch = async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
          throw new Error("External fetch disabled in the isolated fixture");
        }
        return localFetch(input, init);
      };
    `, { flag:"wx", mode:0o600 });
    const seed = spawn(process.execPath, ["--import","tsx","src/db/seed.ts"],{env, stdio:"inherit"});
    const [code] = await once(seed, "exit");
    if (code !== 0) throw Error("Seed failed");
    const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", production ? "start" : "dev",
      "--hostname","127.0.0.1","--port",String(port)], {
      env: { ...env, NODE_OPTIONS: [process.env.NODE_OPTIONS, '--require="' + preload.replaceAll("\\","/") + '"'].filter(Boolean).join(" ") },
      stdio:"inherit",
    });
    await once(server, "spawn");
    let closing: Promise<void> | undefined;
    const close = () => closing ??= (async () => {
      try {
        if (server.exitCode === null && server.signalCode === null) {
          const stopped = once(server,"exit");
          if (!production && process.platform === "win32" && server.pid) {
            // On Windows kill() terminates the CLI without notifying its dev worker.
            await promisify(execFile)("taskkill.exe", ["/PID", String(server.pid), "/T", "/F"], { windowsHide:true })
              .catch(error => { if (server.exitCode === null && server.signalCode === null) throw error; });
          } else server.kill();
          await stopped;
        }
      } finally {
        await database.close();
      }
    })();
    const ready = async () => {
      for (let i=0; i<60; i++) {
        if (server.exitCode !== null || server.signalCode !== null) throw Error("Fixture server stopped before it was ready.");
        const response = await fetch(url + "/api/courses", { signal:AbortSignal.timeout(15000) }).catch(() => null);
        if (response?.ok) return;
        await delay(500);
      }
      throw Error("Timed out waiting for the local fixture.");
    };
    return { url, secret, client:database.client, close, server, ready };
  } catch (error) {
    await database.close();
    throw error;
  }
}

if (process.argv.includes("--serve")) {
  fixtureServer(false).then(async ({server,close}) => {
    const stop = () => { void close().catch(() => { process.exitCode = 1; }); };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    try {
      const [code] = await once(server, "exit");
      if (code) process.exitCode = code;
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      await close();
    }
  }).catch(() => { console.error("Unable to start fixture server."); process.exitCode=1; });
}
