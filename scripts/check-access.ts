import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fixtureServer } from "./fixture-server";

// Asks for every page and API method of the built app as a visitor, with a forged and an expired session, as a
// learner and as an admin. The routes come from src/app, and a route is private unless it is listed here.
const PUBLIC_PAGES = ["/", "/blog", "/blog/[slug]", "/blog/admin", "/blog/student", "/courses", "/courses/[slug]", "/login",
  "/news", "/roadmap", "/roadmap/[slug]", "/verify", "/verify/[trackingNo]"];
const PUBLIC_API = ["GET /api/blogs", "GET /api/blogs/[slug]", "GET /api/certificates/[trackingNo]/pdf", "GET /api/courses",
  "GET /api/courses/[slug]/roadmap", "GET /api/news", "GET /api/verify/[trackingNo]/badge.json", "GET /api/verify/search"];
// Better Auth and Inngest check their own requests. The nightly check runs once in 20 hours, whoever asks.
const OWN_CHECKS = ["/api/auth/[...all]", "/api/inngest", "/api/cron/video-check"];
const ADMIN_ONLY = ["DELETE /api/blogs/[slug]", "DELETE /api/blogs/[slug]/comments"];

function files(name: string) {
  return readdirSync("src/app", { recursive: true, encoding: "utf8" }).map(file => file.replaceAll("\\", "/"))
    .filter(file => file === name || file.endsWith("/" + name));
}
const address = (file: string) => "/" + file.split("/").slice(0, -1).filter(part => !/^\(.*\)$/.test(part)).join("/");
const fill = (route: string) => route.replace("[slug]", "pl-demo-101").replace("[trackingNo]", "PLA-2026-DEMO-00101").replace("[id]", "unknown");

async function run() {
  const { client, url, secret, close, ready } = await fixtureServer(true, 3184);
  const sql = async (text: string, values: unknown[] = []) => (await client.query(text, values)).rows;
  try {
    await ready();
    const cookie = (token: string, key = secret) =>
      "better-auth.session_token=" + encodeURIComponent(token + "." + createHmac("sha256", key).update(token).digest("base64"));
    async function login(id: string, role: "learner" | "admin", expires = "1 hour") {
      const token = randomBytes(32).toString("hex");
      await sql(`INSERT INTO "user" (id,name,email,role,email_verified) VALUES ($1,$1,$1 || '@example.invalid',$2,true)`, [id, role]);
      await sql("INSERT INTO session(id,user_id,token,updated_at,expires_at) VALUES ($1,$1,$2,now(),now()+$3::interval)", [id, token, expires]);
      return cookie(token);
    }
    const [owner, other, admin, expired] = [await login("owner", "learner"), await login("other", "learner"),
      await login("admin", "admin"), await login("late", "admin", "-1 minute")];
    const [{ token }] = await sql("SELECT token FROM session WHERE id='admin'");
    const strangers = { visitor: "", "forged session": cookie(token, "not-the-secret"), "expired session": expired };
    const ask = (path: string, who: string, method = "GET", body?: unknown, headers: Record<string, string> = {}) => fetch(url + path, {
      method, redirect: "manual", headers: { cookie: who, origin: url, ...(method === "GET" ? {} : { "content-type": "application/json" }), ...headers },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    });

    const pages = files("page.tsx").map(address).sort();
    const privatePages = pages.filter(page => !PUBLIC_PAGES.includes(page));
    assert.deepEqual(PUBLIC_PAGES.filter(page => !pages.includes(page)), [], "PUBLIC_PAGES names a page that no longer exists");
    // A browser that already shows a layout asks only for the page inside it, so a page must not rely on its layout.
    async function open(file: string, session: string, inside: boolean) {
      const segments = file.split("/").slice(0, -1);
      const tree = segments.reduceRight<unknown[]>((child, segment) => [segment, { children: child }], ["__PAGE__", {}, null, "refetch"]);
      const headers: Record<string, string> = inside
        ? { RSC: "1", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(["", { children: tree }])) } : {};
      let response = await ask(address(file), session, "GET", undefined, headers);
      const corrected = response.headers.get("location");
      if (inside && corrected?.includes("_rsc=")) response = await ask(corrected.replace(url, ""), session, "GET", undefined, headers);
      const text = await response.text();
      const target = response.headers.get("location") ?? /NEXT_REDIRECT;\w+;([^;]+)/.exec(text)?.[1] ?? "";
      return { status: response.status, text, target: target.replace(url, "") };
    }
    for (const file of files("page.tsx").filter(name => privatePages.includes(address(name)))) {
      const page = address(file);
      for (const inside of [false, true]) {
        for (const [who, session] of Object.entries(strangers)) {
          const { text, target } = await open(file, session, inside);
          assert.ok(target.startsWith("/login"), `${page} doesn't send a ${who} to the sign-in page`);
          assert.ok(!text.includes("@example.invalid") && !text.includes("AdminControlRoom"), `${page} shows content to a ${who}`);
        }
        const learner = await open(file, owner, inside);
        if (page.startsWith("/admin")) assert.ok(learner.target === "/dashboard" && !learner.text.includes("AdminControlRoom"), page + " opens for a learner");
        else assert.deepEqual([learner.status, learner.target], [200, ""], page);
        const boss = await open(file, admin, inside);
        assert.deepEqual([boss.status, boss.target], [200, ""], page);
      }
    }
    console.log(`PASS ${privatePages.length} private pages: ${privatePages.join(", ")}`);

    const api: string[] = [];
    for (const file of files("route.ts")) {
      const route = address(file);
      if (OWN_CHECKS.includes(route)) continue;
      const methods = [...readFileSync("src/app/" + file, "utf8").matchAll(/^export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/gm)].map(match => match[1]);
      assert.ok(methods.length, route + " exports no method that this check can read");
      api.push(...methods.map(method => method + " " + route));
    }
    assert.deepEqual(PUBLIC_API.filter(route => !api.includes(route)), [], "PUBLIC_API names a route that no longer exists");
    const status = async (route: string, session: string) => {
      const [method, path] = route.split(" ");
      const response = await ask(fill(path), session, method);
      await response.arrayBuffer();
      return response.status;
    };
    const privateApi = api.filter(route => !PUBLIC_API.includes(route));
    for (const route of privateApi) {
      for (const [who, session] of Object.entries(strangers)) assert.equal(await status(route, session), 401, `${route} as a ${who}`);
      if (route.includes(" /api/admin/") || ADMIN_ONLY.includes(route)) assert.equal(await status(route, owner), 403, route + " as a learner");
    }
    for (const route of PUBLIC_API) assert.ok(![401, 403].includes(await status(route, "")), route + " isn't public");
    console.log(`PASS ${privateApi.length} private and ${PUBLIC_API.length} public API methods`);

    // Signed in, but the data belongs to somebody else.
    const call = async (path: string, method: string, body: unknown, session: string, expected: number) => {
      const response = await ask(path, session, method, body);
      const data = await response.json().catch(() => null);
      assert.equal(response.status, expected, `${method} ${path}: ${data?.error?.code ?? ""}`);
      return data;
    };
    const [lesson, quizItem] = await sql(`SELECT i.id, q.id AS quiz FROM module_items i JOIN modules m ON m.id=i.module_id
      LEFT JOIN quizzes q ON q.module_item_id=i.id WHERE i.item_type IN ('class','quiz') ORDER BY m.order_index,i.order_index LIMIT 2`);
    const notes = "/api/items/" + lesson.id + "/notes";
    await call(notes, "GET", undefined, other, 404);
    for (const session of [owner, other]) await call("/api/courses/pl-demo-101/enroll", "POST", {}, session, 201);
    const note = await call(notes, "POST", { content: "Only mine", video_timestamp: "00:01" }, owner, 201);
    assert.deepEqual((await call(notes, "GET", undefined, other, 200)).notes, []);
    await call(notes, "DELETE", { note_id: note.id }, other, 404);
    assert.equal((await call(notes, "GET", undefined, owner, 200)).notes.length, 1);

    const attempt = (await call("/api/quizzes/" + quizItem.quiz + "/start", "POST", {}, owner, 200)).attempt_id;
    await call("/api/quizzes/attempts/" + attempt + "/submit", "POST", { answers: {} }, other, 403);
    await call("/api/quizzes/attempts/" + attempt + "/terminate", "POST", {}, other, 403);
    assert.equal((await sql("SELECT status FROM quiz_attempts WHERE id=$1", [attempt]))[0].status, "in_progress");

    const article = { title: "An article of the owner", content_md: "Text ".repeat(40), category: "student_blog", tags: [] };
    const { slug } = await call("/api/blogs", "POST", article, owner, 201);
    await call("/api/blogs/" + slug, "PATCH", { ...article, title: "Changed by somebody else" }, other, 404);
    await call("/api/blogs", "POST", { ...article, category: "admin_update" }, other, 403);
    await call("/api/blogs/" + slug, "DELETE", {}, owner, 403);
    assert.equal((await sql("SELECT title FROM blog_posts WHERE slug=$1", [slug]))[0].title, article.title);

    const profile = await call("/api/me/profile", "GET", undefined, other, 200);
    assert.ok(!JSON.stringify(profile).includes("owner@"));
    // A role in the request must not count. Only the database decides who is an admin.
    await call("/api/admin/access", "POST", { role: "admin", course_id: "x", person: "other@example.invalid" }, other, 403);
    await sql("UPDATE \"user\" SET role='learner' WHERE id='admin'");
    assert.equal(await status("GET /api/admin/students", admin), 403);
    await sql("DELETE FROM session WHERE id='owner'");
    assert.equal(await status("GET /api/me/profile", owner), 401);
    console.log("PASS notes, quiz attempts, articles and profiles of other people, a removed admin role and a closed session");
  } finally {
    await close();
  }
}

run().catch(error => {
  console.error("Access check failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
