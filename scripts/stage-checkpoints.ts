import { basename, join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import type { Client } from "pg";
import { reviewBank } from "../src/db/review-bank";
import { validQuiz } from "../src/lib/assessment-quality";

export async function prepareCheckpoints(client: Client, directory: string, priorDrafts?: string) {
  if (new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw Error("Local staging only.");
  if (priorDrafts && basename(priorDrafts) !== priorDrafts) throw Error("Expected a staging filename.");
  const prior: {id:string;bank:unknown}[] = priorDrafts
    ? JSON.parse(readFileSync(join(directory, priorDrafts),"utf8")) : [];
  await client.query("BEGIN");
  try {
    const result = await client.query(`select c.code, i.id, i.title, i.target_duration_minutes, q.question_bank,
      q.pass_threshold from courses c join modules m on m.course_id=c.id join module_items i on i.module_id=m.id
      join quizzes q on q.module_item_id=i.id where not c.is_published and c.code <> 'PL-DEMO-101'
      and i.item_type='quiz' and i.sourcing->>'status' is distinct from 'approved' for update of c,i,q`);
    const templates = result.rows.filter(({id, question_bank: bank, code, title}) => {
      if (!Array.isArray(bank) || bank.length !== 20) return false;
      if (priorDrafts) {
        return bank.every(q => q?.draft === true) && isDeepStrictEqual(prior.find(b => b.id === id)?.bank, bank)
          && !isDeepStrictEqual(reviewBank(code,title),bank);
      }
      return bank.every(q => q?.prompt === bank[0]?.prompt && !q.draft) &&
        /Which concept is part of the core workflow of|এর মূল কার্যপ্রবাহের কোন ধারণাটি সঠিক/.test(bank[0].prompt);
    });
    if (templates.length) {
      writeFileSync(join(directory, "checkpoints-" + Date.now() + ".json"), JSON.stringify(templates),
        {flag:"wx", mode:0o600});
    }
    for (const row of templates) {
      const bank = reviewBank(row.code, row.title);
      if (!validQuiz(bank) || bank.some(q => !q.draft)) throw Error("Invalid review deck.");
      await client.query("UPDATE quizzes SET question_bank=$1, pass_threshold=90 WHERE module_item_id=$2",
        [JSON.stringify(bank),row.id]);
      await client.query("UPDATE module_items SET target_duration_minutes=20 WHERE id=$1",[row.id]);
    }
    await client.query("COMMIT");
    console.log(templates.length, "unchanged checkpoints backed up and replaced with unapproved drafts.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
