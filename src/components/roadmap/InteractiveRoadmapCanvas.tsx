"use client";

import { useState } from "react";
import { durationLabel, StageInspector } from "./StageInspector";
import { courseBranchTracks, trackLabel } from "@/lib/tracks";
import type { PublicRoadmap, RoadmapMission, RoadmapStage } from "./types";
import styles from "./roadmap.module.css";

interface StageGroup {
  mission: RoadmapMission | null;
  stages: RoadmapStage[];
}

function groupStages({ missions, stages }: PublicRoadmap) {
  const groups = new Map<string, StageGroup>(missions.map((mission) => [mission.id, { mission, stages: [] }]));
  const flat: StageGroup = { mission: null, stages: [] };
  for (const stage of stages) {
    const group = stage.mission_id ? groups.get(stage.mission_id) : undefined;
    (group ?? flat).stages.push(stage);
  }
  return [...(flat.stages.length ? [flat] : []), ...groups.values()];
}

function trackOf({ mission }: StageGroup) {
  return mission?.is_bonus_reward ? "bonus" : mission?.track_key ?? "shared";
}

function StageNodes({ groups, selectedId, select }: {
  groups: StageGroup[];
  selectedId?: string;
  select: (id: string) => void;
}) {
  return groups.map(({ mission, stages }) => (
    <div className={styles.mission} key={mission?.id ?? "flat"}>
      {mission && <h4 className={styles.missionTitle}>{mission.title}</h4>}
      {stages.length === 0 && <p className={styles.empty}>Modules for this mission are being prepared.</p>}
      <ol className={styles.nodes}>
        {stages.map((stage) => (
          <li key={stage.id}>
            <button type="button" aria-pressed={selectedId === stage.id} aria-controls="roadmap-inspector"
              onClick={() => select(stage.id)} className={styles.node}>
              <span className={styles.nodeMeta}>Module {stage.order_index}
                <span>{durationLabel(stage.items.reduce((sum, item) => sum + Math.max(0, item.target_duration_minutes), 0))}</span>
              </span>
              <span className={styles.nodeTitle}>{stage.title}<span aria-hidden="true">↗</span></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  ));
}

export function InteractiveRoadmapCanvas({ roadmap }: { roadmap: PublicRoadmap }) {
  const groups = groupStages(roadmap);
  const core = groups.filter((group) => trackOf(group) !== "bonus");
  const bonus = groups.filter((group) => trackOf(group) === "bonus");
  const hasFork = roadmap.course.has_dual_track && core.some((group) => trackOf(group) !== "shared");
  const foundation = hasFork ? core.filter((group) => trackOf(group) === "shared") : core;
  const initial = [...foundation, ...core, ...bonus].find((group) => group.stages.length)?.stages[0];
  const [selectedId, setSelectedId] = useState(initial?.id);
  const stage = roadmap.stages.find((candidate) => candidate.id === selectedId) ?? initial;

  function select(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 800px)").matches) {
      document.getElementById("roadmap-inspector")?.focus();
    }
  }

  const nodeProps = { selectedId: stage?.id, select };
  return (
    <div className={styles.workspace}>
      <section className={styles.graph} aria-labelledby="curriculum-heading">
        <div className={styles.graphHeader}>
          <h2 id="curriculum-heading">Curriculum map</h2>
          <span>{roadmap.stages.length} {roadmap.stages.length === 1 ? "module" : "modules"}</span>
        </div>
        {groups.length === 0 && <p className={styles.empty}>The curriculum outline is being prepared.</p>}
        <StageNodes groups={foundation} {...nodeProps} />
        {hasFork && (
          <section className={styles.specializations} aria-label="Specialization tracks">
            <h3>Choose a specialization</h3>
            <div className={styles.fork}>
              {courseBranchTracks(roadmap.missions).map((track) => {
                const branch = core.filter((group) => trackOf(group) === track);
                return (
                  <div className={styles.branch} key={track}>
                    <h4>{trackLabel(track)}</h4>
                    {branch.length ? <StageNodes groups={branch} {...nodeProps} /> : <p className={styles.empty}>Outline coming soon.</p>}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        {bonus.length > 0 && (
          <details className={styles.bonus} open={core.every((group) => !group.stages.length) || undefined}>
            <summary>Bonus electives</summary>
            <StageNodes groups={bonus} {...nodeProps} />
          </details>
        )}
      </section>
      {stage && <StageInspector stage={stage} />}
    </div>
  );
}
