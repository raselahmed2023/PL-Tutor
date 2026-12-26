# Quiz quality review

## Status on December 26, 2026

The course files hold **165 quizzes, one for each module**, with 20 different questions each. The 2 quizzes of the demo course are approved. The other **163 are checked drafts**: their questions and answers were corrected and solved again, but no teacher has approved them.

The live site still uses the older question banks described below. It doesn't open a quiz with repeated or unapproved questions, so today only the demo course has a quiz that opens. In the other courses, learners see a notice that the checkpoint needs editorial review, and the next module stays locked. To open the quizzes:

1. The owner or a subject reviewer approves them.
2. The draft marks are removed from the approved questions in `content/courses/<slug>/quizzes.json`.
3. After a fresh backup, `npm run db:quizzes -- --apply` copies them to the live database. The [deployment guide](deployment_guide.md) has the steps.

### What was checked

|Check|Result|
|---|---|
|Every different question of the 163 drafts, solved without the answer key|2,404 of 2,404 answers agree with the key|
|The 68 questions with a new wording or new choices, solved again|68 of 68 agree|
|The reasons given for the 326 worked problems|No wrong answer and no wrong calculation. 12 texts were corrected|
|The copy to the live site, tried on a temporary database filled from a live backup|All 165 quizzes open and can be passed. Videos, IDs and learner progress stay the same|

The questions were solved by independent AI reviewers, not by teachers. Such a check finds wrong keys, a second right answer and unclear wording. It doesn't show how hard a quiz is for real learners, and a fluent speaker should still read the language quizzes.

### What was corrected

* **17 quizzes had wrong answer keys:** all quizzes of `PL-BI-201` (4), `PL-LC-201` (6) and `PL-PDM-201` (7). Their situations and problems stood in the wrong order in `src/db/expansion-checkpoints.json`, so most of the questions 10–18 and question 20 had a meaningless answer. All 17 lists were written again.
* **AI RAG Checkpoint** (`PL-FSAI-201`, module 5) had no question about AI. It now covers document chunks, tool descriptions, a second AI provider and measuring retrieval.
* **About 40 questions** could be read in two ways or had a second possible answer. They have a clearer wording.
* **12 explanations** used the wrong Bangla grammar term for "I" and "we" or pointed to "the first option", although the site shuffles the options.
* **Arabic sentences with a blank** showed the blank on the wrong side. The quiz page now keeps it in place (`src/lib/arabic-text.ts`).

### How the lists are built

`reviewBank` in `src/db/review-bank.ts` turns lists of terms, situations and problems into 20 questions. It expects a fixed order. A unit test stops lists in which a situation stands where a problem belongs:

|Field|Expected content|
|---|---|
|`cases` 1–5|One situation for each of the cards 1–5, in the same order|
|`cases` 6–10|One complete problem: question, right answer, two wrong answers, reason|
|`prior` 1–4|One situation for each of the cards 6–9, in the same order|

The rest of this page is the review from December 15–17, 2026.

## Findings from the December 15, 2026 catalog

The read-only snapshot contained 147 modules and 124 stored checkpoints. In 123 banks a single prompt was repeated 20 times. The remaining bank belonged to the SQL demo. It did not repeat one prompt, but its legacy questions need editorial metadata and explanations.

Counting quiz rows alone understated the gaps. Twenty-four modules had no checkpoint, including 23 with a class or conceptual session. One other module held two checkpoints. A module has a single pass timestamp, so combining two exams there risks treating a midterm pass as a final pass.

### All 23 teaching modules without a checkpoint in the snapshot

Module numbers below refer to the original order within each course. The fresh development seed now supplies a draft checkpoint for each listed non-demo module. The demo uses a separate SQL maintenance bank. Electives remain optional for graduation.

|Course|Original position|Module|
|---|---:|---|
|PL-AIE-401|1|Module 00: Must Know|
|PL-AIML-301|5|Generative AI & Vectorless RAG Elective|
|PL-CSF-101|5|Bonus Week — Advanced Algorithms|
|PL-CYB-201|1|Cyber Basics, Law and Lab Setup|
|PL-CYB-201|2|Linux and Networking|
|PL-CYB-201|3|OS, Databases, Cloud and VPS|
|PL-CYB-201|5|Network Security and Vulnerability Assessment|
|PL-CYB-201|7|Recon and Bug Bounty|
|PL-CYB-201|9|SOC, SIEM and EDR|
|PL-CYB-201|10|Incident Response and Purple Team|
|PL-CYB-201|12|AI and Agentic AI Security|
|PL-CYB-201|14|Capstone and Demo Day|
|PL-DA-101|5|Career Prep & Final Capstone|
|PL-DEMO-101|2|Maintain the catalog|
|PL-FDE-201|1|Getting Ready to Build|
|PL-FDE-201|2|Software Engineering Fundamentals|
|PL-FDE-201|4|Interactive Software Engineering|
|PL-FDE-201|6|Full-Cycle Feature Development|
|PL-FDE-201|7|Backend Engineering with Python & FastAPI|
|PL-FDE-201|9|Applied AI Engineering & Integrations|
|PL-FDE-201|10|Business Discovery & Solution Architecture|
|PL-FSAI-201|6|Deployment, CI/CD & Capstone|
|PL-FSAI-201|7|System Design & Testing Elective|

The additional gap was **PL-ART-102, module 4, Capstone Studio**, a studio module with no class or conceptual session. Its new draft assesses presentation and layout decisions. This assessment complements the project rubric.

**PL-CSF-101, module 3, Introduction to Data Structures** held both *Data Structures Midterm Quiz* and *Milestone 03 Quiz: Introduction to Data Structures*. The development curriculum now ends the original module at the midterm and puts the later lessons and milestone checkpoint in *Stacks, Queues and Trees*. That adds one module and retains both assessments.

## Revised assessment material

|Dataset|Checkpoints|Questions|Review status|
|---|---:|---:|---|
|Reworked non-demo checkpoints|123|2,460|Unapproved drafts|
|Added non-demo checkpoints, including Capstone Studio|23|460|Unapproved drafts|
|Fresh local SQL demo|2|40|Learner fixtures for development|
|Fresh local seed with optional drafts|148|2,960|146 draft checkpoints and two demo fixtures|

The isolated staging run added the 24 missing checkpoints and split the data structures module. The resulting 148 modules have 148 checkpoints, including 147 unapproved drafts and one preserved legacy SQL demo bank. That last bank still needs revision. The fresh development seed supplies both SQL fixtures and skips courses that already exist. The staging changes left the published catalog intact.

Each new bank has four foundation, five concept, five application, four scenario and two advanced questions. The non-demo material uses prerequisite recall and concept discrimination, contextual prompts and two independently written problems with worked explanations. The advanced problems no longer repeat an earlier application prompt. Examples include tracing a Python comprehension, checking a proposed UI change against keyboard requirements, applying a token budget, and interpreting short conversations through Bangla in Mandarin, Turkish and Arabic. The cybersecurity material focuses on defensive engineering and responsible review.

Question IDs are stable within each bank. The server shuffles both questions and choices while remapping the correct index. Its public attempt payload contains only ID, prompt and options. The configured pass mark is 90% on 20 questions. Seventeen correct answers score 85% and eighteen score 90%. The timer runs for 20 minutes with a ten-minute retry cooldown. A draft flag blocks both learner attempts and publication even when the bank passes structural checks.

## Verification and editorial work

Run the focused checks from the repository root.

```sh
node --import tsx --test tests/quiz-content.test.ts tests/quality.test.ts tests/learning.test.ts
```

All 17 tests in this focused run passed on December 16, 2026. They covered the 123 replacement banks, 23 supplemental banks, both demo banks, unique prompts within each attempt, question IDs, answer remapping, public payload shape, scoring and time boundaries. A new test caught two demo CSV choices that became identical after punctuation normalization. The revised distractor now passes the same validator as the published-course editor. See the [testing report](testing_report.md) for integration coverage. The separate [course review](course_quality_report.md) identifies publication blockers by course and lesson.

Some questions intentionally revisit concepts from the preceding module. Distinct prompt text does not by itself demonstrate independent reasoning. Before publishing, have a subject reviewer solve each assessment without the answer key, check each distractor for ambiguity, and compare questions within the same attempt for indirect hints. Reviewers should replace weak distractors and short definition-based explanations where the rationale for a choice is unclear. A fluent reviewer should check language, register, script and translations. No learner response data was used to calibrate difficulty or measure discrimination. None of the non-demo banks has received final pedagogical approval.
