# Quiz quality review

## Status on December 26, 2026

The course files now hold **165 quizzes, one for each module**. Every quiz has 20 different questions. Two are approved (both in the demo course) and **163 are drafts that wait for a reviewer**. **17 of these drafts have wrong answer keys** and must be corrected first.

The live site still uses the older question banks described below. It doesn't open a quiz with repeated or unreviewed questions. So today only the demo course has a quiz that opens. In the other courses, learners see a notice that the checkpoint needs editorial review, and the next module stays locked. To solve this:

1. The 17 drafts below are corrected.
2. A subject reviewer solves each quiz without the answer key and checks the other choices and the explanations.
3. The reviewer removes the draft mark from the approved questions.
4. The approved quizzes are copied to the live database, with a backup first.

### Drafts with wrong answer keys

A check on December 26 found the same fault in every quiz of three courses:

|Course|Quizzes with the fault|
|---|---:|
|PL-BI-201|4|
|PL-LC-201|6|
|PL-PDM-201|7|

In these quizzes, most of the questions 10–18 and question 20 have a wrong or meaningless answer, so nobody can reach 90%. Questions 1–9 and 19 are fine. The structural checks can't notice this, because every question has a valid form.

The cause is the order of the entries in `src/db/expansion-checkpoints.json`. `reviewBank` in `src/db/review-bank.ts` expects this order:

|Field|Expected content|
|---|---|
|`cases` 1–5|One situation for each of the cards 1–5, in the same order|
|`cases` 6–10|One complete problem: question, right answer, two wrong answers, reason|
|`prior` 1–4|One situation for each of the cards 6–9, in the same order|

The file holds ten situations in a free order in `cases` and general statements in `prior`. Correct the file, then build the `quizzes.json` of these three courses again.

The other 146 drafts come from files with the right order. One situation question from each of them was read, and every answer was right. That sample doesn't replace a review.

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
