import { interleaveCurriculumItems } from "@/lib/curriculum";
import type { RoadmapStage } from "./types";
import styles from "./roadmap.module.css";

const activities = {
  instruction: "Instructions",
  class: "Class",
  conceptual_session: "Conceptual session",
  assignment: "Assignment",
  quiz: "Quiz",
  project: "Project",
  capstone: "Capstone",
  mock_interview: "Mock interview",
};

export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && `${hours}h`, remainder && `${remainder}m`].filter(Boolean).join(" ") || "0m";
}

export function StageInspector({ stage }: { stage: RoadmapStage }) {
  const effort = new Map<keyof typeof activities, number>();
  let total = 0;
  for (const item of stage.items) {
    const minutes = Math.max(0, item.target_duration_minutes);
    effort.set(item.item_type, (effort.get(item.item_type) ?? 0) + minutes);
    total += minutes;
  }

  return (
    <aside className={styles.inspector} id="roadmap-inspector" aria-label="Stage inspector" tabIndex={-1}>
      <header>
        <div className={styles.kicker}>Stage inspector <span>Module {stage.order_index}</span></div>
        <h3 aria-live="polite">{stage.title}</h3>
      </header>
      {stage.learning_objectives.length > 0 && (
        <section>
          <h4>Learning objectives</h4>
          <ul className={styles.objectives}>{stage.learning_objectives.map((objective, i) => <li key={i}>{objective}</li>)}</ul>
        </section>
      )}
      {total > 0 && (
        <section>
          <h4>Effort allocation <span>{durationLabel(total)}</span></h4>
          <div className={styles.effortBar} aria-hidden="true">
            {Array.from(effort, ([type, minutes]) => (
              <span key={type} data-activity={type} style={{ width: `${minutes / total * 100}%` }} />
            ))}
          </div>
          <dl className={styles.legend}>
            {Array.from(effort, ([type, minutes]) => (
              <div key={type}><dt><i data-activity={type} />{activities[type]}</dt><dd>{durationLabel(minutes)}</dd></div>
            ))}
          </dl>
        </section>
      )}
      <section>
        <h4>In this module</h4>
        {stage.items.length ? (
          <ol className={styles.items}>{interleaveCurriculumItems(stage.items).map((item) => (
            <li key={item.id}><span>{activities[item.item_type]}</span>{item.title}</li>
          ))}</ol>
        ) : <p className={styles.empty}>Lessons for this module are being prepared.</p>}
      </section>
    </aside>
  );
}
