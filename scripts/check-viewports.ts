import { strict as assert } from "node:assert";
import { chromium, type Browser } from "@playwright/test";
import { fixtureServer } from "./fixture-server";

const provided = process.env.TEST_BASE_URL;
if (provided && !["localhost", "127.0.0.1"].includes(new URL(provided).hostname)) throw Error("Run against a local fixture server.");
const widths = [320, 360, 375, 390, 414, 768, 1024, 1366, 1440, 1920];
const routes = ["/", "/courses", "/courses/pl-demo-101", "/roadmap", "/roadmap/pl-demo-101", "/verify",
  "/verify/PLA-2026-DEMO-00101", "/login", "/blog/student", "/blog/admin", "/news"];

async function main() {
  const fixture = provided ? undefined : await fixtureServer(process.env.TEST_DEV !== "1",3183);
  const baseURL = new URL(provided || fixture!.url).origin;
  let browser: Browser | undefined;
  const failures: string[] = [];
  try {
    await fixture?.ready();
    browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
    const page = await browser.newPage({ baseURL, reducedMotion: "reduce" });
    await page.route("**/*", route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
    page.on("pageerror", error => failures.push(`${new URL(page.url()).pathname} · ${error.name}`));
    for (const route of routes) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 120000 });
      if (response?.status() !== 200) failures.push(route + " · HTTP " + response?.status());
      await page.locator("main h1").first().waitFor({ timeout: 60000 });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const heading = await page.locator("main h1").first().innerText();
      if (/couldn.t load|not found|unavailable|404/i.test(heading)) failures.push(route + " · unexpected state");
      for (const width of widths) {
        await page.setViewportSize({ width, height: 850 });
        const issues = await page.evaluate(async () => {
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const issues: string[] = [];
          const doc = document.documentElement;
          if (doc.scrollWidth > doc.clientWidth + 1) issues.push("horizontal overflow by " + (doc.scrollWidth - doc.clientWidth));
          const links = Array.from(document.querySelectorAll(".public-bar a, .nav-toggle, .profile-button")).filter(node => node.getBoundingClientRect().width > 0);
          for (let i = 1; i < links.length; i++) {
            const a = links[i - 1].getBoundingClientRect();
            const b = links[i].getBoundingClientRect();
            if (a.right > b.left + 1 && a.bottom > b.top && a.top < b.bottom) issues.push("navigation overlap");
          }
          const input = document.querySelector<HTMLInputElement>("#tracking-number");
          if (input && input.clientWidth < 230) issues.push("tracking field clipped");
          if (document.querySelector(".public-nav a[href='/dashboard']")) issues.push("dashboard in public nav");
          return issues;
        });
        for (const issue of issues) failures.push(route + " · " + width + "px · " + issue);
      }
      console.log(route, widths.length, "widths checked");
    }
    const catalog = "/courses?category=Science&q=demo";
    await page.goto(catalog);
    await page.locator(".nav-account").click();
    await page.waitForURL("**/login?next=*");
    assert.equal(new URL(page.url()).searchParams.get("next"), catalog);
    await page.goBack();
    assert.equal(new URL(page.url()).pathname, "/courses");
    await page.setViewportSize({ width: 320, height: 850 });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Student Blog" }).click();
    await page.waitForURL("**/blog/student");
    assert.equal(await page.locator(".public-nav a[aria-current=page]").textContent(), "Student Blog");
    await page.goto("/dashboard?tab=request");
    const auth = new URL(page.url());
    assert.equal(auth.pathname, "/login");
    assert.equal(auth.searchParams.get("next"), "/dashboard?tab=request");
    await page.goto("/blog?tab=admin");
    await page.waitForURL("**/blog/admin");
    assert.equal(await page.locator("main h1").first().innerText(), "Admin Blog");
    assert.deepEqual(failures, []);
    console.log("Public viewport and navigation checks passed.");
  } finally {
    try { await browser?.close(); }
    finally { await fixture?.close(); }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
