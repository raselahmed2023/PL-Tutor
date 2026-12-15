import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { chromium, type Browser, type Page } from "@playwright/test";
import { fixtureServer } from "./fixture-server";

const widths = [320, 360, 375, 390, 414, 768, 1024, 1366, 1440, 1920];

async function run() {
  const fixture = await fixtureServer(true, 3182);
  const { client, secret, url } = fixture;
  let browser: Browser | undefined;
  const failures: string[] = [];
  try {
    for (let i = 0; i < 60; i++) {
      if (await fetch(url + "/api/courses").then(response => response.ok).catch(() => false)) break;
      await delay(500);
    }
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
    async function login(role: "learner" | "admin") {
      const token = randomBytes(32).toString("hex");
      await client.query('INSERT INTO "user" (id,name,email,role,email_verified) VALUES ($1,$2,$3,$1,true)',
        [role, role === "learner" ? "Nadia Rahman" : "Review Faculty", role + "@example.invalid"]);
      await client.query("INSERT INTO session(id,user_id,token,expires_at,updated_at) VALUES ($1,$1,$2,now()+interval '1 hour',now())", [role, token]);
      const context = await browser!.newContext({ baseURL: url, reducedMotion: "reduce" });
      await context.addCookies([{
        name: "better-auth.session_token", url,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      }]);
      const page = await context.newPage();
      await page.route("**/*", route => new URL(route.request().url()).origin === url ? route.continue() : route.abort());
      page.on("pageerror", err => failures.push(new URL(page.url()).pathname + " · " + err.name));
      return page;
    }

    async function checkWidths(page: Page, path: string) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await page.locator("main h1").first().waitFor({ timeout: 15000 });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      assert.equal(new URL(page.url()).pathname, path);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 850 });
        const extra = await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          return document.documentElement.scrollWidth - document.documentElement.clientWidth;
        });
        if (extra > 1) failures.push(path + " · " + width + "px · horizontal overflow by " + extra);
      }
      console.log(path, "10 widths checked");
    }

    const learner = await login("learner");
    const admin = await login("admin");
    const enrollment = await learner.request.post("/api/courses/pl-demo-101/enroll", { data: {} });
    assert.equal(enrollment.status(), 201);
    await checkWidths(learner, "/dashboard");
    await checkWidths(learner, "/analytics");
    await checkWidths(learner, "/notifications");
    await learner.getByText("Class available").first().waitFor();
    await checkWidths(learner, "/courses/pl-demo-101");
    await learner.getByRole("button", { name: "Ask Professor Tou" }).click();
    const mentor = learner.getByRole("complementary", { name: "Professor Tou" });
    await mentor.getByLabel("Provider").selectOption("anthropic");
    await mentor.getByLabel("Ask about this lesson").fill("Explain the first objective.");
    await mentor.getByRole("button", { name: "Send" }).click();
    // The fixture explicitly clears the Anthropic provider key, so this cannot invoke a paid provider.
    await mentor.getByText(/provider is not configured/).waitFor({ timeout: 10000 });
    await mentor.getByRole("button", { name: "Close Professor Tou" }).click();
    console.log("PASS isolated mentor unconfigured state");
    await checkWidths(admin, "/admin");
    await checkWidths(learner, "/blog/student");
    await learner.getByText("+ Write Post").click();
    await learner.getByLabel("Title", { exact: true }).fill("Practice journal");
    await learner.getByLabel("Article", { exact: true }).fill("An example with **Markdown**.");
    await learner.getByRole("button", { name: "Publish article" }).click();
    await learner.waitForURL(/\/blog\/practice-journal-/);
    const article = new URL(learner.url()).pathname;
    await learner.getByText("Edit article").click();
    await learner.getByLabel("Title", { exact: true }).fill("Updated journal");
    await learner.getByRole("button", { name: "Save changes" }).click();
    await learner.getByRole("heading", { name: "Updated journal" }).waitFor();
    await learner.getByLabel("Add a comment").fill("An isolated discussion.");
    await learner.getByRole("button", { name: "Post comment" }).click();
    await learner.getByText("An isolated discussion.").waitFor();
    await checkWidths(admin, article);
    admin.on("dialog", dialog => dialog.accept());
    await admin.getByRole("button", { name: "Delete comment" }).click();
    await admin.getByText("An isolated discussion.").waitFor({ state: "detached" });
    await admin.goto("/blog/admin");
    assert.equal(await admin.getByText("Updated journal").count(), 0);
    console.log("PASS article creation, author edit, comments, moderation and feed separation");

    await learner.getByRole("button", { name: "Open profile menu" }).click();
    await learner.getByRole("button", { name: "Professor Tou BYOK Settings" }).click();
    await learner.getByLabel("API Key").fill("fixture-value");
    await learner.getByRole("button", { name: "Save settings" }).click();
    assert.equal(await learner.evaluate(() => !!sessionStorage.getItem("pl:byok") && !localStorage.getItem("pl:byok")), true);
    await learner.goto("/dashboard");
    await learner.getByRole("button", { name: "Logout" }).click();
    await learner.waitForURL(url + "/");
    assert.equal(await learner.evaluate(() => sessionStorage.getItem("pl:byok")), null);
    console.log("PASS temporary credentials and dashboard logout");
    assert.deepEqual(failures, []);
  } finally {
    await browser?.close();
    await fixture.close();
  }
}

run().catch(error => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else console.error(error instanceof Error ? error.message.split("\n").slice(0,5).join("\n") : "Portal test failed");
  process.exitCode = 1;
});
