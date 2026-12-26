import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { chromium, type Browser, type Page } from "@playwright/test";
import { fixtureServer } from "./fixture-server";

const widths = [320, 360, 375, 390, 414, 768, 1024, 1366, 1440, 1920];

async function checkDraftStudio(admin: Page, learner: Page) {
  await admin.getByText("Create a course draft", { exact: true }).click();
  const draft = admin.locator("form").filter({ has: admin.getByRole("button", { name:"Create draft" }) });
  await draft.getByLabel("Course code").fill("PL-LOGIC-101");
  await draft.getByLabel("Public URL slug").fill("logic-foundations");
  await draft.getByLabel("Course title").fill("Logic foundations");
  await draft.getByLabel("Language").fill("English");
  await draft.getByLabel("Planned hours").fill("2");
  await draft.getByLabel("Course description").fill("Build truth tables and evaluate simple logical statements.");
  await draft.getByRole("button", { name:"Create draft" }).click();
  const card = admin.getByRole("article").filter({ has:admin.getByRole("heading", { name:"Logic foundations" }) });
  await card.getByRole("button", { name:"Preview and review course" }).click();
  await card.getByText("Add a module", { exact:true }).click();
  await card.getByLabel("Module title").fill("Boolean operators");
  await card.getByLabel("Learning objectives, one per line").fill("Construct a truth table");
  await card.getByRole("button", { name:"Add module", exact:true }).click();
  await card.getByText("Add class, assessment or other item").click();
  await card.getByLabel("Item title").fill("Conjunction and disjunction");
  await card.getByLabel("Syllabus bullets, one per line").fill("Truth tables\nLogical conjunction\nLogical disjunction");
  await card.getByRole("button", { name:"Add curriculum item" }).click();
  await card.getByText("Conjunction and disjunction · 120 min", { exact:true }).waitFor();
  await card.getByText(/Quality report .*0\/1 sessions with videos/).waitFor();
  await card.getByRole("status").filter({ hasText:/Draft saved/ }).waitFor();
  assert.equal(await card.getByRole("button", { name:"Publish reviewed revision" }).isDisabled(), true);
  const catalog = await learner.request.get("/api/courses");
  assert.equal(catalog.status(), 200);
  const data = await catalog.json();
  assert.deepEqual(data.courses.map((course:{slug:string}) => course.slug), ["pl-demo-101"]);
  console.log("PASS admin draft creation, curriculum editing and publication gate");
}

async function run() {
  const fixture = await fixtureServer(process.env.TEST_DEV !== "1", 3182);
  const { client, secret, url } = fixture;
  let browser: Browser | undefined;
  const failures: string[] = [];
  try {
    await fixture.ready();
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
        const overflow = await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          if (extra <= 1) return null;
          const offenders = Array.from(document.querySelectorAll("body *"))
            .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1 ||
              el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
            .slice(0, 8).map(el => el.tagName + "." + el.getAttribute("class")?.slice(0, 95)
              + " right=" + Math.round(el.getBoundingClientRect().right) + " scroll=" + el.scrollWidth);
          return "horizontal overflow by " + extra + " · " + offenders.join(", ");
        });
        if (overflow) failures.push(path + " · " + width + "px · " + overflow);
      }
      console.log(path, "10 widths checked");
    }

    const learner = await login("learner");
    const admin = await login("admin");
    const enrollment = await learner.request.post("/api/courses/pl-demo-101/enroll", { data: {} });
    assert.equal(enrollment.status(), 201);
    await checkWidths(learner, "/dashboard");
    assert.equal(await learner.getByRole("button", { name: "Soft Cancel" }).count(), 0);
    assert.equal(await learner.getByRole("menuitem", { name: "Logout" }).count(), 0);
    const cancelRes = await learner.request.post("/api/courses/pl-demo-101/cancel", { data: {} });
    assert.equal(cancelRes.status(), 403);
    await learner.getByLabel("Course title").fill("Logic and reasoning");
    await learner.getByLabel("Outline", { exact: true }).fill("Truth tables, inference rules and proof.");
    await learner.getByRole("button", { name: "Submit request" }).click();
    await learner.getByText("Your syllabus request is in the review queue.").waitFor();
    await checkWidths(learner, "/analytics");
    const heatmap = learner.getByRole("group", { name: /Daily completion activity/ });
    const lastDay = heatmap.getByRole("button").last();
    await lastDay.focus();
    await learner.keyboard.press("ArrowLeft");
    assert.equal(await heatmap.locator("button[tabindex='0']").count(), 1);
    assert.equal(await lastDay.evaluate(day => document.activeElement !== day), true);
    await checkWidths(learner, "/notifications");
    await learner.getByRole("link", { name: /Course request pending.*Logic and reasoning/ }).waitFor();
    await learner.getByText("Class available").first().waitFor();
    console.log("PASS authenticated syllabus request and learner notifications");
    await checkWidths(learner, "/courses/pl-demo-101");
    // Check the hydrated failure state and opened drawer too. External IFrame requests are blocked.
    await learner.setViewportSize({ width:320, height:850 });
    await learner.locator("#lesson").getByRole("alert").filter({hasText:/YouTube player could not load/}).waitFor();
    assert.ok(await learner.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    await learner.getByRole("button", { name:"Open syllabus" }).click();
    const drawer = learner.getByRole("dialog", { name:"Course syllabus" });
    await drawer.getByLabel("Search lessons").fill("catalog");
    await drawer.getByText("Maintain a changing library catalog", {exact:true}).waitFor();
    assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    // Escape in a populated native search field first clears the query in Chrome.
    await drawer.getByRole("button",{name:"Close syllabus"}).focus();
    await learner.keyboard.press("Escape");
    await drawer.waitFor({state:"hidden"});
    await learner.setViewportSize({ width:1366, height:850 });
    console.log("PASS narrow player error, mobile syllabus search and Escape");
    await learner.getByRole("button", { name: "Ask Professor Tou" }).click();
    const mentor = learner.getByRole("complementary", { name: "Professor Tou" });
    await mentor.getByLabel("Provider").selectOption("anthropic");
    await mentor.getByLabel("Ask about this lesson").fill("Explain the first objective.");
    const reply = learner.waitForResponse("**/api/tou/chat", { timeout: 15000 });
    await mentor.getByRole("button", { name: "Send" }).click();
    // The fixture explicitly clears the Anthropic provider key, so this cannot invoke a paid provider.
    const response = await reply;
    const result = await response.json();
    assert.equal(result?.error?.code, "AI_NOT_CONFIGURED", "Mentor response " + response.status() + " " + (result?.error?.code || "unexpected body"));
    await mentor.getByText(/provider is not configured/).waitFor({ timeout: 10000 });
    await mentor.getByRole("button", { name: "Close Professor Tou" }).click();
    console.log("PASS isolated mentor unconfigured state");
    await checkWidths(admin, "/admin");
    await checkDraftStudio(admin, learner);
    await checkWidths(learner, "/blog");
    await learner.getByText("+ Write Post").click();
    await learner.getByLabel("Title", { exact: true }).fill("Practice journal");
    await learner.getByLabel("Article", { exact: true }).fill("An example with **Markdown**.");
    await learner.getByRole("button", { name: "Publish article" }).click();
    await learner.waitForURL(/\/blog\/practice-journal-/);
    const article = new URL(learner.url()).pathname;
    // Test the manual copy fallback without touching the host clipboard.
    await learner.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true }));
    await learner.getByRole("button", { name: "Copy share link" }).click();
    assert.equal(await learner.getByLabel("Share link", { exact: true }).inputValue(), url + article);
    await learner.getByText("Edit article").click();
    await learner.getByLabel("Title", { exact: true }).fill("Updated journal");
    await learner.getByRole("button", { name: "Save changes" }).click();
    await learner.getByRole("heading", { name: "Updated journal" }).waitFor();
    await learner.getByLabel("Add a comment").fill("An isolated discussion.");
    await learner.getByRole("button", { name: "Post comment" }).click();
    await learner.getByText("An isolated discussion.").waitFor();
    const like = (page: Page) => page.getByRole("button", { name: /^Like Updated journal/ });
    const saved = (page: Page) => page.waitForResponse(response => response.url().endsWith("/like") && response.ok());
    await Promise.all([saved(learner), like(learner).click()]);
    assert.equal(await like(learner).getAttribute("aria-pressed"), "true");
    // A repeated like must not count twice.
    const repeat = await learner.request.post("/api" + article.replace("/blog/", "/blogs/") + "/like", { data: {} });
    assert.deepEqual(await repeat.json(), { liked: true, like_count: 1 });
    await admin.goto("/blog");
    await Promise.all([saved(admin), like(admin).click()]);
    await admin.getByRole("button", { name: "Like Updated journal · 2 likes" }).waitFor();
    await admin.getByRole("link", { name: "1 comment on Updated journal" }).waitFor();
    await learner.reload();
    await learner.getByRole("button", { name: "Like Updated journal · 2 likes", pressed: true }).waitFor();
    await Promise.all([saved(learner), like(learner).click()]);
    await learner.reload();
    await learner.getByRole("button", { name: "Like Updated journal · 1 like", pressed: false }).waitFor();
    await checkWidths(learner, "/blog");
    const visitor = await browser.newPage({ baseURL: url });
    assert.equal((await visitor.request.post("/api" + article.replace("/blog/", "/blogs/") + "/like", { data: {} })).status(), 401);
    await visitor.goto(article);
    await visitor.getByRole("link", { name: /Sign in to like/ }).click();
    await visitor.waitForURL(address => address.pathname === "/login" && address.searchParams.get("next") === article);
    await visitor.close();
    console.log("PASS article likes, unlike, counts and sign-in prompt");
    await checkWidths(admin, article);
    admin.on("dialog", dialog => dialog.accept());
    await admin.getByRole("button", { name: "Delete comment" }).click();
    await admin.getByText("An isolated discussion.").waitFor({ state: "detached" });
    await admin.goto("/blog/admin");
    assert.equal(await admin.getByText("Updated journal").count(), 0);
    console.log("PASS article creation, author edit, comments, moderation and feed separation");

    await learner.getByRole("button", { name: "Open profile menu" }).click();
    await learner.getByRole("menuitem", { name: "Professor Tou BYOK Settings" }).click();
    await learner.getByLabel("API Key").fill("fixture-value");
    await learner.getByRole("button", { name: "Save settings" }).click();
    assert.equal(await learner.evaluate(() => !!sessionStorage.getItem("pl:byok") && !localStorage.getItem("pl:byok")), true);
    await learner.goto("/dashboard");
    await learner.getByRole("button", { name: "Open profile menu" }).click();
    await learner.getByRole("menuitem", { name: "Logout" }).click();
    await learner.waitForURL(url + "/");
    assert.equal(await learner.evaluate(() => sessionStorage.getItem("pl:byok")), null);
    console.log("PASS temporary credentials and dashboard logout");
    assert.deepEqual(failures, []);
  } finally {
    try { await browser?.close(); }
    finally { await fixture.close(); }
  }
}

run().catch(error => {
  if (error instanceof assert.AssertionError) console.error(error.message);
  else console.error(error instanceof Error ? error.message.split("\n").slice(0,5).join("\n") : "Portal test failed");
  process.exitCode = 1;
});
