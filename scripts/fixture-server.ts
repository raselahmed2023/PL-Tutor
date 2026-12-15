import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localDatabase } from "./local-postgres";

export async function fixtureServer(production: boolean, port = 3174) {
  const dir = mkdtempSync(join(tmpdir(),"pl-fixture-"));
  const database = await localDatabase(dir, port + 51000, false);
  const url = "http://127.0.0.1:" + port;
  const secret = randomBytes(32).toString("hex");
  const env = {
    ...process.env, BETTER_AUTH_URL:url, NEXT_PUBLIC_APP_URL:url, BETTER_AUTH_SECRET:secret,
    GOOGLE_GENERATIVE_AI_API_KEY:"", ANTHROPIC_API_KEY:"", OPENAI_API_KEY:"", RESEND_API_KEY:"",
    YOUTUBE_API_KEY:"", INNGEST_EVENT_KEY:"", INNGEST_SIGNING_KEY:"", ADMIN_EMAIL:"admin@example.invalid",
  };
  const seed = spawn(process.execPath, ["--import","tsx","src/db/seed.ts"],{env, stdio:"inherit"});
  const code = await new Promise(resolve => seed.once("exit",resolve));
  if (code !== 0) { await database.close(); throw Error("Seed failed"); }
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", production ? "start" : "dev",
    "--hostname","127.0.0.1","--port",String(port)], { env, stdio:"inherit" });
  const close = async () => {
    server.kill();
    await database.close();
  };
  return { url, secret, client:database.client, close, server };
}

if (process.argv.includes("--serve")) {
  fixtureServer(false).then(({server,close}) => {
    server.once("exit", () => void close());
    process.once("SIGINT", () => server.kill());
  }).catch(() => { console.error("Unable to start fixture server."); process.exitCode=1; });
}
