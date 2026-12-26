import { strict as assert } from "node:assert";
import test from "node:test";
import { safeReturnTo, loginLink } from "../src/lib/return-to";
import { pageNumber, pageOf } from "../src/lib/pagination";
import { blogFeeds, isBlogCategory } from "../src/lib/blog";
import { getDailyNews, normalizedStoryUrl } from "../src/server/news-aggregator";
import { resolveProviders, streamMentorReply, touSystemPrompt } from "../src/server/ai-router";
import { parseByok } from "../src/hooks/useByokConfig";
import { decodePcm } from "../src/components/tou/live-voice";
import { readBlogPost } from "../src/server/blogs";
import { deflateSync } from "node:zlib";
import { extractPdfText, parseDriveDocumentLink, readDriveDocument, stripHtmlToText } from "../src/server/drive-link-parser";
import { isAcademyRequest } from "../src/server/request-origin";
import { GET as runNightlyCheck } from "../src/app/api/cron/video-check/route";

test("Mentor and course requests use the configured public origin behind a proxy", () => {
  const publicUrl = "https://academy.invalid/";
  const request = (headers: Record<string, string>) => new Request("http://localhost:3000/api/tou/chat", { headers });
  assert.equal(isAcademyRequest(request({ origin: "https://academy.invalid" }), publicUrl), true);
  assert.equal(isAcademyRequest(request({ origin: "http://localhost:3000" }), publicUrl), false);
  assert.equal(isAcademyRequest(request({ origin: "https://other.invalid", "x-forwarded-host": "other.invalid" }), publicUrl), false);
  assert.equal(isAcademyRequest(request({ origin: "null" }), publicUrl), false);
  assert.equal(isAcademyRequest(request({ "sec-fetch-site": "cross-site" }), publicUrl), false);
  assert.equal(isAcademyRequest(request({}), publicUrl), true);
});

test("Drive reader bounds redirects and rejects non-Google destinations before requesting them", async t => {
  assert.equal(parseDriveDocumentLink("https://docs.google.com:8443/document/d/a/edit"), null);
  const network = t.mock.method(globalThis, "fetch", async () => new Response(null, {
    status: 302, headers: { Location: "https://other.invalid/document" },
  }));
  await assert.rejects(readDriveDocument("https://docs.google.com/document/d/example/edit"), { code: "DRIVE_REDIRECT_BLOCKED" });
  assert.equal(network.mock.callCount(), 1);
});

test("Document text is read in reasonable time, whatever the file contains", () => {
  const page = "BT [(Hel) -20 (lo \\(PDF\\))] TJ (Second line) Tj <4F4B> Tj ET";
  const compressed = deflateSync(Buffer.from(page, "latin1")).toString("latin1");
  const pdf = (text: string) => Buffer.from("%PDF-1.7\n" + text, "latin1");
  assert.equal(extractPdfText(pdf(`<< /Filter /FlateDecode >>\nstream\r\n${compressed}\r\nendstream`)), "Second line OK Hello (PDF)");
  assert.equal(extractPdfText(pdf(`stream\n(One) Tj\nendstream stream\n(Two) Tj\nendstream`)), "One\nTwo");

  const started = performance.now();
  // Bookmark names in a list, streams that never end and tags that never close.
  assert.equal(extractPdfText(pdf("[" + "(Chapter) ".repeat(100_000) + "] (Text) Tj")), "Text");
  extractPdfText(pdf("stream\n".repeat(300_000) + "Tj"));
  extractPdfText(pdf("(" + "\u00a0".repeat(300_000) + ") Tj"));
  stripHtmlToText("<script ".repeat(300_000));
  stripHtmlToText("<".repeat(1_000_000));
  assert.ok(performance.now() - started < 5000, "a crafted document blocks the reader");

  assert.equal(stripHtmlToText("<style>p{}</style><p>One &amp; two</p><script>if (a < b) {}</script><p>Three</p>"), "One & two\n Three");
});

test("Only local destinations survive OAuth, including selected lessons and comment anchors", () => {
  for (const path of ["/courses/typescript?lesson=two", "/dashboard?tab=request", "/blog/example#comments", "/analytics", "/admin"]) {
    assert.equal(safeReturnTo(path), path);
    assert.equal(new URL(loginLink(path), "https://academy.invalid").searchParams.get("next"), path);
  }
  for (const path of ["/login", "//other.invalid", "/\\other.invalid", "/%2Fother.invalid", "/api/auth", "/blog/../login", "https://other.invalid", null]) {
    assert.equal(safeReturnTo(path), "/dashboard");
  }
});

test("Articles use separate feeds and bounded, normalized input", () => {
  assert.equal(blogFeeds.admin_update.path, "/blog/admin");
  assert.equal(blogFeeds.student_blog.path, "/blog/student");
  assert.equal(isBlogCategory("news"), false);
  const post = { title: "  Practice ", category: "student_blog", content_md: "My project", tags: [" code ", "code"] };
  assert.deepEqual(readBlogPost(post)?.tags, ["code"]);
  assert.equal(readBlogPost({ ...post, category: "news" }), null);
  assert.equal(readBlogPost({ ...post, title: " " }), null);
  assert.equal(readBlogPost({ ...post, content_md: "a".repeat(64001) }), null);
});

test("Pagination rejects invalid indices and exposes a stable next page", () => {
  for (const value of ["-1", "0", "3.1", "100000000", "1e8", ["3"]]) assert.equal(pageNumber(value), 1);
  const items = Array.from({ length: 13 }, (_, index) => index + 1);
  assert.equal(pageOf(items, 1).hasMore, true);
  assert.deepEqual(pageOf(items, 2), { items: [13], hasMore: false });
});

test("RSS fixture removes tracking duplicates without mixing editorial feeds", async t => {
  assert.equal(normalizedStoryUrl("javascript:alert(1)"), null);
  assert.equal(normalizedStoryUrl("https://name:password@example.invalid/"), null);
  assert.equal(normalizedStoryUrl("https://example.invalid/read?utm_source=test&issue=4#header"), "https://example.invalid/read?issue=4");
  const feed = `<rss version="2.0"><channel><title>Art</title>
    <item><title>First item</title><link>https://example.invalid/article</link><pubDate>Mon, 20 Apr 2026 01:00:00 GMT</pubDate></item>
    <item><title>Second copy</title><link>https://example.invalid/article?utm_source=feed</link><pubDate>Mon, 20 Apr 2026 01:00:00 GMT</pubDate></item></channel></rss>`;
  t.mock.method(globalThis, "fetch", async () => new Response(feed));
  const result = await getDailyNews("Art");
  assert.equal(result.articles.length, 1);
  assert.equal(result.articles[0].topic, "Art");
  assert.equal(result.articles[0].url, "https://example.invalid/article");
});

test("BYOK stays with its selected provider and malformed browser entries are rejected", () => {
  const config = { provider: "gemini", key: "fixture-value" };
  assert.deepEqual(parseByok(JSON.stringify(config)), config);
  assert.equal(parseByok("invalid"), null);
  assert.equal(parseByok(JSON.stringify({ ...config, key: "key\nextra" })), null);
  assert.deepEqual(resolveProviders("gemini", "fixture-value"), [config]);
  assert.deepEqual(resolveProviders("invalid", "fixture-value"), []);
  assert.deepEqual(resolveProviders(undefined, "fixture-value"), []);
  assert.match(touSystemPrompt("socratic"), /one focused guiding question/);
  assert.match(touSystemPrompt("assignment"), /Do not write the submission/);
});

test("An unconfigured provider fails before any outbound call", async t => {
  const original = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  const network = t.mock.method(globalThis, "fetch", async () => { throw Error("Unexpected network request."); });
  try {
    const providers = resolveProviders("anthropic");
    assert.deepEqual(providers, []);
    await assert.rejects(streamMentorReply([{ role: "user", content: "Explain an invariant." }], providers, new AbortController().signal));
    assert.equal(network.mock.callCount(), 0);
  } finally { if (original !== undefined) process.env.ANTHROPIC_API_KEY = original; }
});

test("Streaming SDK handles a local OpenAI-compatible fixture and redacts credentials from the reply", async t => {
  const fixture = (content: string, done = false) => "data: " + JSON.stringify({
    id: "fixture", object: "chat.completion.chunk", created: 1, model: "fixture-model",
    choices: [{ index: 0, delta: { content }, finish_reason: done ? "stop" : null }],
  }) + "\n\n";
  const response = fixture("An invariant ") + fixture("holds throughout.", true) + "data: [DONE]\n\n";
  const network = t.mock.method(globalThis, "fetch", async () => new Response(response, {
    headers: { "Content-Type": "text/event-stream" },
  }));
  const result = await streamMentorReply([{ role: "user", content: "Explain an invariant." }],
    [{ provider: "openai", key: "fixture-value" }], new AbortController().signal);
  assert.equal(await result.text(), "An invariant holds throughout.");
  assert.equal(result.headers.get("X-AI-Provider"), "openai");
  assert.match(result.headers.get("cache-control")!, /no-store/);
  assert.equal(network.mock.callCount(), 1);
});

test("Voice playback converts signed little-endian PCM without persisting audio", () => {
  const data = Buffer.from([0x00, 0x80, 0x00, 0x00, 0x00, 0x40]).toString("base64");
  assert.deepEqual([...decodePcm(data)], [-1, 0, 0.5]);
});

test("The nightly video check needs the cron secret when one is set, and does nothing without a YouTube key", async t => {
  const { CRON_SECRET: secret, YOUTUBE_API_KEY: key } = process.env;
  t.after(() => {
    for (const [name, value] of Object.entries({ CRON_SECRET: secret, YOUTUBE_API_KEY: key })) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  delete process.env.YOUTUBE_API_KEY;
  process.env.CRON_SECRET = "night";
  const open = (authorization?: string) =>
    runNightlyCheck(new Request("https://academy.invalid/api/cron/video-check", { headers: authorization ? { authorization } : {} }));
  assert.equal((await open()).status, 401);
  assert.equal((await open("Bearer day")).status, 401);
  assert.deepEqual(await (await open("Bearer night")).json(), { skipped: true });
  delete process.env.CRON_SECRET;
  assert.deepEqual(await (await open()).json(), { skipped: true });
});
