import { nanoid } from "nanoid";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import type { Client } from "pg";
import { checkpointTitle, reviewBank } from "../src/db/review-bank";
import { writingQuiz } from "../src/db/demo-questions";
import { validQuiz } from "../src/lib/assessment-quality";
import { catalogProject, wayfindingProject } from "../src/db/project-briefs";

// For the local, curriculum-only clone. Never move gates for current learners.
export async function completeCheckpoints(client: Client, directory: string) {
  const url = new URL(process.env.DATABASE_URL!);
  if (url.hostname !== "127.0.0.1" || url.port !== "55438") throw Error("Staging only.");
  await client.query("BEGIN");
  try {
    await client.query("LOCK TABLE courses, modules, module_items, quizzes, assignments, enrollments IN SHARE ROW EXCLUSIVE MODE");
    if ((await client.query("SELECT 1 FROM courses WHERE is_published UNION ALL SELECT 1 FROM enrollments LIMIT 1")).rowCount) {
      throw Error("Only unoccupied draft copies can be prepared.");
    }
    const modules = (await client.query(`SELECT m.*, c.code FROM modules m JOIN courses c ON c.id=m.course_id
      ORDER BY m.course_id,m.order_index DESC`)).rows;
    const items = (await client.query("SELECT * FROM module_items ORDER BY order_index")).rows;
    const quizzes = (await client.query("SELECT * FROM quizzes")).rows;
    const gaps = modules.filter(m=>items.filter(i=>i.module_id===m.id && i.item_type==="quiz").length!==1);
    const projects = [
      { code:"PL-DEMO-101", module:"Maintain the catalog", minutes:45, brief:catalogProject },
      { code:"PL-ART-102", module:"Color, Typography & Architectural Drawing", minutes:90, brief:wayfindingProject },
    ].filter(p=>modules.some(m=>m.code===p.code) && !items.some(i=>i.item_type==="project" &&
      modules.some(m=>m.id===i.module_id && m.code===p.code)));
    const finale = modules.find(m=>m.code==="PL-N8N-201" && m.title==="Deployment, Security, Evals & Career Finale");
    const tail = finale ? items.filter(i=>i.module_id===finale.id && [4,5,6].includes(i.order_index)) : [];
    const reorder = tail.map(i=>i.item_type).join() === "quiz,capstone,class" &&
      tail[2].title.startsWith("Class 24: Capstone Demo") && tail[2].sourcing?.status !== "approved" &&
      quizzes.find(q=>q.module_item_id===tail[0].id)?.question_bank.every((q:{draft?:boolean})=>q.draft);
    if (gaps.length || projects.length || reorder) {
      const assignments = (await client.query("SELECT * FROM assignments")).rows;
      writeFileSync(join(directory,"pre-checkpoint-layout-"+Date.now()+".json"),
        JSON.stringify({modules,items,quizzes,assignments}), {flag:"wx",mode:0o600});
    }
    let added=0, split=0;
    for (const mod of gaps) {
      const syllabus = items.filter(i=>i.module_id===mod.id);
      const gates = syllabus.filter(i=>i.item_type==="quiz");
      if (gates.length) {
        if (mod.code !== "PL-CSF-101" || mod.title !== "Introduction to Data Structures" || gates.length!==2 ||
          gates[0].title!=="Data Structures Midterm Quiz" || gates[1].title!=="Milestone 03 Quiz: Introduction to Data Structures" ||
          !gates.every(i=>quizzes.find(q=>q.module_item_id===i.id)?.question_bank.every((q:{draft?:boolean})=>q.draft))) {
          throw Error("Unknown checkpoint layout. Review the draft manually.");
        }
        for (const next of modules.filter(m=>m.course_id===mod.course_id && m.order_index>mod.order_index)) {
          await client.query("UPDATE modules SET order_index=order_index+1 WHERE id=$1",[next.id]);
        }
        const newModule = nanoid();
        await client.query(`INSERT INTO modules(id,course_id,mission_id,order_index,title,learning_objectives)
          VALUES($1,$2,$3,$4,'Stacks, Queues and Trees',$5)`,[newModule,mod.course_id,mod.mission_id,mod.order_index+1,
          JSON.stringify(["Implement and test stacks, queues, heaps and binary trees.",
            "Compare traversal strategies and choose an appropriate container."])]);
        await client.query(`UPDATE module_items SET module_id=$1, order_index=order_index-$2
          WHERE module_id=$3 AND order_index>$2`,[newModule,gates[0].order_index,mod.id]);
        split++;
        continue;
      }
      const demo = mod.code==="PL-DEMO-101" && mod.title==="Maintain the catalog";
      const title = demo ? "Catalog maintenance checkpoint" : checkpointTitle(mod.title);
      if (!title) throw Error("No reviewed mapping for the missing checkpoint.");
      const draft = demo ? writingQuiz.map(q=>({...q,draft:true})) : reviewBank(mod.code,title);
      if (!validQuiz(draft)) throw Error("Check question bank.");
      const last = syllabus.findLastIndex(i=>["class","conceptual_session"].includes(i.item_type));
      const position = syllabus.find((i,n)=>n>last && ["project","capstone","mock_interview"].includes(i.item_type))?.order_index
        ?? (syllabus.at(-1)?.order_index ?? 0)+1;
      for (const item of syllabus.filter(i=>i.order_index>=position).reverse()) {
        await client.query("UPDATE module_items SET order_index=order_index+1 WHERE id=$1",[item.id]);
      }
      const itemId = nanoid();
      await client.query(`INSERT INTO module_items(id,module_id,order_index,item_type,title,target_duration_minutes)
        VALUES($1,$2,$3,'quiz',$4,20)`,[itemId,mod.id,position,title]);
      await client.query("INSERT INTO quizzes(id,module_item_id,question_bank,pass_threshold) VALUES($1,$2,$3,90)",
        [nanoid(),itemId,JSON.stringify(draft)]);
      added++;
    }
    // When the final class followed its own quiz, move it ahead of that quiz and the capstone.
    if (reorder) {
      const free = Math.max(...items.filter(i=>i.module_id===finale.id).map(i=>i.order_index))+1;
      for (const [index,position] of [[2,free],[1,6],[0,5],[2,4]]) {
        await client.query("UPDATE module_items SET order_index=$1 WHERE id=$2",[position,tail[index].id]);
      }
    }
    for (const project of projects) {
      const mod = modules.find(m=>m.code===project.code && m.title===project.module);
      if (!mod) throw Error("Expected the original module for a missing project.");
      const current = (await client.query("SELECT * FROM module_items WHERE module_id=$1 ORDER BY order_index",[mod.id])).rows;
      const position = current.find(i=>i.item_type==="capstone")?.order_index ?? current.at(-1).order_index+1;
      for (const item of current.filter(i=>i.order_index>=position).reverse()) {
        await client.query("UPDATE module_items SET order_index=order_index+1 WHERE id=$1",[item.id]);
      }
      const id = nanoid();
      await client.query(`INSERT INTO module_items(id,module_id,order_index,item_type,title,target_duration_minutes,instruction_markdown)
        VALUES($1,$2,$3,'project',$4,$5,$6)`,[id,mod.id,position,project.brief.title,project.minutes,project.brief.prompt]);
      await client.query(`INSERT INTO assignments(id,module_item_id,course_id,type,prompt,rubric)
        VALUES($1,$2,$3,'module_project',$4,$5)`,[nanoid(),id,mod.course_id,project.brief.prompt,JSON.stringify(project.brief.rubric)]);
    }
    await client.query("COMMIT");
    console.log(projects.length,"missing draft projects added. Reordered final teaching session:",!!reorder);
    console.log(added,"unapproved checkpoints inserted,",split,"two-checkpoint modules split.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}
