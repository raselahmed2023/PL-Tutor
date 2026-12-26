import test from "node:test";
import assert from "node:assert/strict";
import { clockLabel, hasPlayedEveryChapter, isPlaybackEvent, recordPlayback, videoClip, videoKey, type PlaybackEvent } from "../src/lib/playback";
import { adjacentDayKey, advanceStreak, computeSequentialHomeworkGate, computeUnlockAt, safeTimeZone, visibleStreak } from "../src/server/drip-engine";
import { buildSnapshot, gradeSnapshot, publicQuestions, quizExpiry, validCheckpoint } from "../src/server/quiz-service";
import { hasEnrollmentSlot, hasFullAccess } from "../src/server/enrollment-service";
import { foundationComplete, scheduleModules } from "../src/server/workspace";
import { interleaveCurriculumItems } from "../src/lib/curriculum";
import { hasVerifiedVideo, isWithinEducationalDuration } from "../src/server/video-verification";
import { validPlaylist } from "../src/server/course-quality";
import { sanitizeReadingResources } from "../src/lib/reading-resources";
import { normalizeTrackingNumber } from "../src/server/verification";
import { qualifiesForHandsOnBadge } from "../src/server/badge-service";
import { coveredPoints, MAX_CLASS_PARTS, partLabel } from "../src/lib/class-parts";
import { workspaceVideo } from "../src/server/workspace-video";
import { gemAmounts } from "../src/server/gems-service";
import { courseBranchTracks, isBranchTrack, trackLabel } from "../src/lib/tracks";
import { activityMeta, condenseGist, deriveNodeGateInfo, formatItemGist, formatMissionGist, formatModuleGist, partitionRoadmapGroups } from "../src/components/roadmap/roadmap-flow";
import { selectNoticeRecipients } from "../src/lib/notice-targets";
import { usefulInsights } from "../src/lib/learning-insights";
import { textLang } from "../src/lib/text-lang";
import QRCode from "qrcode";
import { renderCertificatePdf } from "../src/server/cert-pdf-template";

test("Three enrollment slots, rewards and approvals", () => {
  assert.deepEqual([0,1,2,3,4].map(hasEnrollmentSlot), [true,true,true,false,false]);
  assert.deepEqual(gemAmounts, { daily_video: 10, quiz_pass: 25, early_unlock_redeem: -20 });
  for (const state of [[], ["pending"], ["approved", "revision_requested"]]) assert.equal(qualifiesForHandsOnBadge(state), false);
  assert.equal(qualifiesForHandsOnBadge(["approved", "approved"]), true);
});

test("Admins and people an admin chose have every lesson open", () => {
  assert.equal(hasFullAccess("admin", null), true);
  assert.equal(hasFullAccess("learner", new Date()), true);
  assert.equal(hasFullAccess("learner", null), false);
  assert.equal(hasFullAccess(undefined, undefined), false);
});

test("Day boundaries and DST changes preserve local evening scheduling and streak dates", () => {
  const beforeDst = new Date("2026-03-08T04:59:59Z");
  const zone = "America/New_York";
  assert.equal(computeUnlockAt(1, beforeDst, zone).toISOString(), beforeDst.toISOString());
  assert.equal(computeUnlockAt(2, beforeDst, zone).toISOString(), "2026-03-09T01:00:00.000Z");
  assert.equal(computeUnlockAt(2, beforeDst, zone, 3).toISOString(), "2026-03-08T22:00:00.000Z");
  assert.equal(computeUnlockAt(2, beforeDst, "Asia/Dhaka", 2).toISOString(), "2026-03-09T13:00:00.000Z");
  const midnight = new Date("2026-03-09T04:05:00Z");
  assert.equal(adjacentDayKey(midnight, zone, -1), "2026-03-08");
  assert.equal(visibleStreak(6, "2026-03-08", zone, midnight), 6);
  // The class after March 7 opened on the evening of the 8th and is on time until the evening of the 9th.
  assert.equal(visibleStreak(6, "2026-03-07", zone, midnight), 6);
  assert.equal(visibleStreak(6, "2026-03-07", zone, new Date("2026-03-10T00:59:00Z")), 6);
  assert.equal(visibleStreak(6, "2026-03-07", zone, new Date("2026-03-10T01:01:00Z")), 0);
  assert.equal(visibleStreak(6, "2026-03-06", zone, midnight), 0);
  const evening = new Date("2026-03-09T01:00:00Z");
  assert.deepEqual(advanceStreak(3, "2026-03-07", evening, zone, midnight), { day: "2026-03-08", streak: 4 });
  assert.equal(advanceStreak(4, "2026-03-08", evening, zone, midnight), null);
  assert.deepEqual(advanceStreak(4, "2026-03-05", evening, zone, midnight), { day: "2026-03-08", streak: 1 });
  assert.deepEqual(advanceStreak(0, null, evening, zone, midnight), { day: "2026-03-08", streak: 1 });
  // A class opened early counts for the day it was finished.
  assert.deepEqual(advanceStreak(2, "2026-03-08", new Date("2026-03-12T01:00:00Z"), zone, midnight), { day: "2026-03-09", streak: 3 });
  assert.equal(adjacentDayKey(new Date("2026-12-31T15:59:00Z"), "Asia/Dhaka", 1), "2027-01-01");
  assert.equal(safeTimeZone("invalid-zone"), "UTC");
});

const makeItem = (id: string, orderIndex: number, itemType: string, moduleId = "m1") => ({
  id, orderIndex, itemType, moduleId, title: id, assignmentId: itemType === "assignment" ? "work" : null,
});
test("First lesson and introduction open together, prior quiz gates every following module", () => {
  const modules = ["m1", "m2", "m3"].map(id => ({id, missionId:null}));
  const items = new Map([
    ["m1",[makeItem("intro", 1, "instruction"), makeItem("one", 2, "class"), makeItem("two", 3, "class"), makeItem("exam", 4, "quiz")]],
    ["m2",[makeItem("three", 1, "class", "m2")]], ["m3",[makeItem("four", 1, "class", "m3")]],
  ]);
  const opts = { startedAt: new Date("2026-01-01T10:00:00Z"), timeZone: "UTC", earlyByItem: new Map<string, number>() };
  const locked = scheduleModules(modules, items, {...opts, passedModules:new Set()});
  assert.deepEqual(locked.moduleUnlock.get("m1"), opts.startedAt);
  assert.deepEqual(locked.itemUnlock.get("intro"), opts.startedAt);
  assert.equal(locked.itemUnlock.get("exam")?.toISOString(), "2026-01-02T21:00:00.000Z");
  assert.equal(locked.moduleGate.get("m3"), false);
  const passed = scheduleModules(modules, items, {...opts, passedModules:new Set(["m1"])});
  assert.equal(passed.moduleGate.get("m2"), true);
  assert.equal(passed.moduleGate.get("m3"), true);
});

test("Sequenced work blocks later lessons until the current enrollment has approval", () => {
  const items = new Map([
    ["m1", [makeItem("one",1,"class"), makeItem("homework",2,"assignment"), makeItem("exam",3,"quiz")]],
    ["m2", [makeItem("two",1,"class","m2")]],
  ]);
  const modules = [{id:"m1"},{id:"m2"}];
  const gate = computeSequentialHomeworkGate(modules, items, new Set());
  assert.deepEqual([...gate.lockedItemIds], ["exam","two"]);
  assert.equal(gate.lockedModuleIds.has("m2"), true);
  assert.equal(computeSequentialHomeworkGate(modules, items, new Set(["work"])).lockedItemIds.size, 0);
});

test("A saved mission-end assignment stays in the same order as the server's lesson gates", () => {
  const items = [makeItem("intro", 1, "class"), makeItem("quiz", 2, "quiz"), makeItem("work", 3, "assignment")];
  assert.deepEqual(interleaveCurriculumItems([...items].reverse()), items);
  assert.deepEqual(interleaveCurriculumItems(items.map(item => ({item_type:item.itemType,order_index:item.orderIndex})))
    .map(item => item.item_type), ["class","quiz","assignment"]);
});

test("Foundation progress requires completed lessons, approval and the checkpoint, excluding later shared work", () => {
  const lesson = {itemType:"class" as const, requiresSubmissionToAdvance:false, progress:{isCompleted:true}};
  const quiz = {itemType:"quiz" as const, requiresSubmissionToAdvance:false};
  const work = {itemType:"assignment" as const, requiresSubmissionToAdvance:true, submission:{adminStatus:"approved"}};
  const shared = {trackKey:"shared" as const, orderIndex:1, quizPassed:true, items:[lesson,work,quiz]};
  assert.equal(foundationComplete([shared, {...shared, orderIndex:5, quizPassed:false}], 2), true);
  assert.equal(foundationComplete([{...shared, quizPassed:false}], 2), false);
  assert.equal(foundationComplete([{...shared, items:[{...lesson, progress:{isCompleted:false}},work,quiz]}], 2), false);
  assert.equal(foundationComplete([{...shared, items:[lesson,{...work, submission:{adminStatus:"pending"}},quiz]}], 2), false);
  assert.equal(foundationComplete([shared], 1), false);
  assert.equal(foundationComplete([shared], Infinity), false);
});

test("Server quiz snapshot remaps answers, hides explanations and keys, and retains deadlines", () => {
  const bank = Array.from({length:20}, (_, i) => ({id:"q"+i, prompt:"Prompt " + i,
    options:["A","B","C","D"], correctIndex:i % 4, topic:"Topic " + i, explanation:"Feedback"}));
  assert.ok(validCheckpoint(bank));
  assert.ok(!validCheckpoint(bank.slice(1)));
  assert.ok(!validCheckpoint([...bank.slice(1), bank[1]]));
  assert.ok(!validCheckpoint([{...bank[0],draft:true},...bank.slice(1)]));
  const snapshot = buildSnapshot(bank);
  assert.ok(snapshot.every(question => question.explanation === "Feedback"));
  assert.ok(publicQuestions(snapshot).every(q => Object.keys(q).sort().join(",") === "id,options,prompt"));
  const answers = Object.fromEntries(snapshot.map(q => [q.id, q.options.indexOf(bank.find(entry => entry.id === q.id)!.options[Number(q.id.slice(1)) % 4])]));
  assert.equal(gradeSnapshot(snapshot, answers).score, 100);
  delete answers.q0; delete answers.q1;
  assert.equal(gradeSnapshot(snapshot, answers).score, 90);
  delete answers.q2;
  assert.equal(gradeSnapshot(snapshot, answers).score, 85);
  const {deadline,cooldownUntil} = quizExpiry(new Date(0));
  assert.equal(deadline, 1200000);
  assert.equal(quizExpiry(new Date(0), deadline - 1).expired, false);
  assert.equal(quizExpiry(new Date(0), deadline).expired, true);
  assert.equal(cooldownUntil.getTime() - deadline, 600000);
});

test("Progress tracks only plausible playback, preserves resume positions and isolates chapter replacements", () => {
  const clip = { id:"lesson-1", youtubeVideoId:"fixtureOnly", title:"Fixture", durationSeconds:120, broken:false, backups:[] };
  const event: PlaybackEvent = { event:"start", videoId:clip.id, youtubeVideoId:clip.youtubeVideoId, rate:2, position:0 };
  assert.equal(isPlaybackEvent(event), true);
  assert.equal(isPlaybackEvent({...event,position:-8}), false);
  assert.equal(isPlaybackEvent({...event,rate:4}), false);
  const key = videoKey(clip.id,clip.youtubeVideoId);
  let state = recordPlayback(null,event,clip,0);
  assert.equal(hasPlayedEveryChapter(state,[clip]), false);
  state = recordPlayback(state,{...event,event:"tick",position:80},clip,1000);
  assert.equal(state.positions[key].watched, 0);
  state = recordPlayback(state,{...event,event:"pause",position:90},clip,6000);
  assert.equal(state.positions[key].position, 90);
  assert.equal(state.studySeconds, 5);
  assert.equal(state.positions[key].watched, 10);
  assert.equal(hasPlayedEveryChapter(state,[clip]), true);
  assert.equal(hasPlayedEveryChapter(state,[clip,{...clip,id:"different"}]), false);
  assert.equal(hasPlayedEveryChapter(state,[{...clip,youtubeVideoId:"replacement"}]), false);
  const gone = {...clip,id:"gone",broken:true};
  assert.equal(hasPlayedEveryChapter(state,[clip,gone]), true);
  assert.equal(hasPlayedEveryChapter(state,[clip,{...gone,backups:[clip]}]), false);
  assert.equal(hasPlayedEveryChapter(null,[gone]), false);
  assert.deepEqual(videoClip(600), {start:0,end:undefined,seconds:600});
  assert.deepEqual(videoClip(600,{startSeconds:100,endSeconds:400}), {start:100,end:400,seconds:300});
  assert.deepEqual(videoClip(600,{startSeconds:100}), {start:100,end:undefined,seconds:500});
  state = recordPlayback(state,{...event,event:"pause",position:95},clip,10000);
  assert.equal(state.positions[key].watched, 10);
  assert.equal(clockLabel(4021), "1:07:01");
});

test("Public verification validates tracking input and the workspace rejects unverified backups", () => {
  assert.equal(normalizeTrackingNumber(" pla-2026-demo-00012 "), "PLA-2026-DEMO-00012");
  assert.equal(normalizeTrackingNumber("../invalid"), null);
  const verified = { youtubeVideoId:"fixtureOnly", videoId:"fixtureOnly", title:"Test fixture", durationSeconds:60,
    available:true, embeddable:true, privacyStatus:"public", languageConfirmed:true, verifiedAt:"2026-10-10T00:00:00Z" };
  const verification = (metadata: Record<string,unknown>) => hasVerifiedVideo(metadata, "fixtureOnly", "Test fixture", 60);
  assert.ok(verification(verified));
  for (const changed of [{videoId:"testPrimary"}, {durationSeconds:45}, {title:"Another title"}, {verifiedAt:"invalid"},
    {embeddable:undefined}, {available:undefined}, {available:false}, {privacyStatus:"private"}]) {
    assert.equal(verification({...verified,...changed}), false);
  }
  const result = workspaceVideo({ id:"fixture", title:"Test", youtubeVideoId:"testPrimary", youtubeStatus:"active", orderIndex:1,
    moduleItemId:"item", durationSeconds:600, metadata:{startSeconds:10,endSeconds:100},
    fallbackSuggestions:[{...verified, verifiedAt:null}, {...verified,available:false}, "invalid",
      {...verified, videoId:"testPrimary", youtubeVideoId:"testPrimary"}, {...verified, videoId:"testPrimary"},
      {...verified, embeddable:undefined}, {...verified, available:undefined}, {...verified, privacyStatus:"private"},
      {...verified, languageConfirmed:false}, {...verified, regionRestriction:{allowed:[]}}, verified, verified] });
  assert.deepEqual(result.backups, [{ youtubeVideoId:"fixtureOnly", title:"Test fixture", durationSeconds:60 }]);
  assert.equal(result.durationSeconds, 90);
  assert.deepEqual(result.covers, []);
});

test("Class parts are numbered after the lesson and keep only valid outline points", () => {
  assert.equal(partLabel("Class 07: Tableau & Looker", 2), "7.2");
  assert.equal(partLabel("Day 45: ক্যাপস্টোন", 1), "45.1");
  assert.equal(partLabel("Conceptual Deep Dive: Graphs", 3), "Part 3");
  assert.deepEqual(coveredPoints({ covers: [3, 0, 3, -1, 1.5, "2"] }), [0, 3]);
  assert.deepEqual(coveredPoints(null), []);
});

test("A long Bengali learner name and mixed-script title render a single-page PDF with embedded font and QR", async () => {
  const trackingNumber = "PLA-2026-DEMO-12345";
  const verifyUrl = "http://localhost:3000/verify/" + trackingNumber;
  const result = await renderCertificatePdf({
    trackingNumber, verifyUrl, qrDataUrl: await QRCode.toDataURL(verifyUrl),
    learnerName: "নাফিসা রহমান খান মজুমদার · Example Learner",
    courseTitle: "TypeScript প্রাথমিক কোর্স " + "Course Title ".repeat(10),
    courseCode: "PL-DEMO-101", totalHours: 22, startDate: "2026-01-01", finishedDate: "2026-03-23",
    issuedAt: new Date("2026-03-23T16:00:00Z"), selectedTrack: null, sha256Hash: "c".repeat(64),
  });
  const pdf = result.toString("latin1");
  assert.match(pdf, /^%PDF-/);
  assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 1);
  assert.match(pdf, /Bengali/);
  assert.match(pdf, /\/Subtype \/Image/);
});

test("Learning Insights leave out sentences that only repeat the title or the topics", () => {
  const insights = {
    whyLearn: "Class 09: Agent Loops establishes why Tool selection matters in real professional work.",
    practicalConnection: "Unbounded loops waste tokens.",
    applications: ["Tool selection in production or applied projects", "Support bots with a cost limit"],
    outcome: "Design a bounded agent loop.",
  };
  const lesson = { itemType: "class", title: "Class 09: Agent Loops", topicBullets: ["Tool selection", "Loop limits"], learningInsights: insights };
  assert.deepEqual(usefulInsights(lesson), {
    reasons: ["Unbounded loops waste tokens."], applications: ["Support bots with a cost limit"], outcome: "Design a bounded agent loop.",
  });
  assert.equal(usefulInsights({ ...lesson, itemType: "quiz" }), null);
  assert.equal(usefulInsights({ ...lesson, learningInsights: null }), null);
  assert.equal(usefulInsights({ ...lesson, learningInsights: { ...insights, practicalConnection: "", applications: [], outcome: " " } }), null);
});

test("Course texts are marked with the language of their script", () => {
  assert.equal(textLang("আরবি বর্ণমালা: ا ب ت"), "bn");
  assert.equal(textLang("你好"), "zh-Hans");
  assert.equal(textLang("كتاب"), "ar");
  assert.equal(textLang("Merhaba"), undefined);
});

test("Dual-track helpers support both technical/thesis and product tracks cleanly", () => {
  assert.deepEqual(courseBranchTracks([{ trackKey: "shared" }, { trackKey: "industry" }, { trackKey: "thesis" }]), ["industry", "thesis"]);
  assert.deepEqual(
    courseBranchTracks([{ trackKey: "shared" }, { trackKey: "product_management" }, { trackKey: "product_design" }]),
    ["product_management", "product_design"],
  );
  assert.equal(isBranchTrack("product_management"), true);
  assert.equal(isBranchTrack("product_design"), true);
  assert.equal(isBranchTrack("shared"), false);
  assert.equal(trackLabel("product_management"), "Product Management (Strategy & GTM)");
  assert.equal(trackLabel("product_design"), "Product Design (UI & Design Systems)");
});

test("Roadmap flow partitions dual-track foundation, branches, shared finale, and gate rules", () => {
  const sampleRoadmap = {
    course: {
      id: "c1",
      code: "PL-PDM-201",
      slug: "product-design-management-mastery",
      title: "Product Design & Management Mastery",
      summary: "Dual-track product mastery.",
      category: "Business" as const,
      language: "English",
      total_hours: 48,
      has_dual_track: true,
      enabled_plugins: ["excalidraw"],
    },
    missions: [
      { id: "m1", title: "Mission 01: Shared Foundation", order_index: 1, track_key: "shared" as const, is_bonus_reward: false },
      { id: "m2", title: "Track A: Product Management", order_index: 2, track_key: "product_management" as const, is_bonus_reward: false },
      { id: "m3", title: "Track B: Product Design", order_index: 3, track_key: "product_design" as const, is_bonus_reward: false },
      { id: "m4", title: "Finale: Shared Capstone", order_index: 4, track_key: "shared" as const, is_bonus_reward: false },
      { id: "m5", title: "Bonus Elective", order_index: 5, track_key: "bonus" as const, is_bonus_reward: true },
    ],
    stages: [
      {
        id: "s1",
        mission_id: "m1",
        order_index: 1,
        title: "Discovery",
        learning_objectives: ["Frame JTBD"],
        items: [
          { module_id: "s1", id: "i1", title: "Class 01: Research", item_type: "class" as const, order_index: 1, target_duration_minutes: 120, topic_bullets: ["JTBD"] },
          { module_id: "s1", id: "i2", title: "Homework 01", item_type: "assignment" as const, order_index: 2, target_duration_minutes: 30, topic_bullets: [] },
          { module_id: "s1", id: "i3", title: "Discovery checkpoint", item_type: "quiz" as const, order_index: 3, target_duration_minutes: 20, topic_bullets: [] },
        ],
      },
      { id: "s2", mission_id: "m2", order_index: 2, title: "PM Strategy", learning_objectives: [], items: [] },
      { id: "s3", mission_id: "m3", order_index: 3, title: "Figma Systems", learning_objectives: [], items: [] },
      { id: "s4", mission_id: "m4", order_index: 4, title: "Product Launch Capstone", learning_objectives: [], items: [] },
      { id: "s5", mission_id: "m5", order_index: 5, title: "Growth Lab", learning_objectives: [], items: [] },
    ],
  };

  const flow = partitionRoadmapGroups(sampleRoadmap);
  assert.equal(flow.hasFork, true);
  assert.deepEqual(flow.branchTracks, ["product_management", "product_design"]);
  assert.deepEqual(flow.foundationGroups.map((g) => g.mission?.id), ["m1"]);
  assert.deepEqual(flow.trackGroups.product_management.map((g) => g.mission?.id), ["m2"]);
  assert.deepEqual(flow.trackGroups.product_design.map((g) => g.mission?.id), ["m3"]);
  assert.deepEqual(flow.finaleGroups.map((g) => g.mission?.id), ["m4"]);
  assert.deepEqual(flow.bonusGroups.map((g) => g.mission?.id), ["m5"]);

  const classGate = deriveNodeGateInfo(sampleRoadmap.stages[0], sampleRoadmap.stages[0].items[0], sampleRoadmap.stages, sampleRoadmap.missions);
  assert.ok(classGate.gateRules.some((r) => r.includes("Homework 01")));
  assert.ok(classGate.gateRules.some((r) => r.includes("90%")));
  const trackGate = deriveNodeGateInfo(sampleRoadmap.stages[1], null, sampleRoadmap.stages, sampleRoadmap.missions);
  assert.ok(trackGate.prerequisites.some((r) => r.includes("Product Management")));
  assert.ok(trackGate.prerequisites.some((r) => r.includes("Discovery")));
  assert.equal(activityMeta("quiz").chipNote, "90% · 20m");
});

test("Roadmap gist helpers condense verbose titles into crisp single-line pills", () => {
  assert.equal(
    formatItemGist({
      title: "Homework 59: Submit a full rehearsal recording and a prioritized improvement checklist.",
      item_type: "assignment",
    }),
    "HW 59 · Full rehearsal recording",
  );
  assert.equal(
    formatItemGist({
      title: "Day 01: Thinking in English — Stop Translating Word-by-Word",
      item_type: "class",
    }),
    "D01 · Thinking in English",
  );
  assert.equal(
    formatItemGist({
      title: "Module 02 Quiz: Spontaneous Everyday Conversations & Social Ease (90% Gate)",
      item_type: "quiz",
    }),
    "M02 Quiz · 90%",
  );
  assert.deepEqual(
    formatModuleGist("Module 02 (Days 8–15): Spontaneous Everyday Conversations & Social Ease", 2),
    { badge: "M02", gist: "Spontaneous Everyday Conversations" },
  );
  assert.deepEqual(
    formatMissionGist("Mission 01 (Days 1–15): Sound Natural, Stop Translating & Master Core Rhythm"),
    { prefix: "Mission 01", gist: "Sound Natural, Stop Translating" },
  );
  assert.equal(condenseGist("Record a 60-second inner-monologue narration describing your morning", 3), "Inner-monologue narration");
});

test("Admin notice recipient selection matches all, inactive, and specific student targets", () => {
  const roster = [
    { user_id: "u1", isActive: true, isRunning: true, isCompleted: false },
    { user_id: "u2", isActive: false, isRunning: true, isCompleted: false },
    { user_id: "u3", isActive: false, isRunning: false, isCompleted: true },
    { user_id: "u4", isActive: false, isRunning: false, isCompleted: false },
  ];
  assert.deepEqual(selectNoticeRecipients(roster, "course_all"), ["u1", "u2", "u3"]);
  assert.deepEqual(selectNoticeRecipients(roster, "course_inactive"), ["u2"]);
  assert.deepEqual(selectNoticeRecipients(roster, "specific_student", "u2"), ["u2"]);
  assert.deepEqual(selectNoticeRecipients(roster, "specific_student", "u4"), []);
});

test("Topic-first educational duration policy accepts 6m-5h videos and rejects shallow clips", () => {
  assert.equal(isWithinEducationalDuration(359), false);
  assert.equal(isWithinEducationalDuration(360), true);
  assert.equal(isWithinEducationalDuration(600), true);
  assert.equal(isWithinEducationalDuration(14400), true);
  assert.equal(isWithinEducationalDuration(18000), true);
  assert.equal(isWithinEducationalDuration(18001), false);
  assert.equal(validPlaylist(120, 600, 1), true);
  assert.equal(validPlaylist(120, 14400, 1), true);
  assert.equal(validPlaylist(120, 300, 1), false);
  assert.equal(validPlaylist(120, 7200, MAX_CLASS_PARTS), true);
  assert.equal(validPlaylist(120, 7200, MAX_CLASS_PARTS + 1), false);
  assert.equal(sanitizeReadingResources([
    { title: "Official Docs", url: "https://react.dev/learn", source: "React Docs", summary: "Guide", type: "docs" },
  ]).length, 1);
});
