"use client";

import Link from "next/link";
import { useEffect } from "react";
import { EnrollButton } from "@/components/courses/EnrollButton";
import { trackLabel } from "@/lib/tracks";
import { activityMeta, deriveNodeGateInfo, orderedStageItems, type RoadmapItem } from "./roadmap-flow";
import type { RoadmapMission, RoadmapStage } from "./types";
import styles from "./roadmap.module.css";

const activities = {
  instruction: "Instructions",
  class: "Class",
  conceptual_session: "Conceptual session",
  assignment: "Assignment",
  quiz: "Quiz Gate (90%)",
  project: "Milestone Project",
  capstone: "Final Capstone",
  mock_interview: "Mock interview",
};

export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours && `${hours}h`, remainder && `${remainder}m`].filter(Boolean).join(" ") || "0m";
}

export interface StageInspectorProps {
  courseSlug: string;
  stage: RoadmapStage;
  selectedItemId?: string | null;
  onSelectItem?: (itemId: string | null) => void;
  stages: RoadmapStage[];
  missions: RoadmapMission[];
  enrolled?: boolean;
  slotsFull?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function StageInspector({
  courseSlug,
  stage,
  selectedItemId = null,
  onSelectItem,
  stages,
  missions,
  enrolled = false,
  slotsFull = false,
  mobileOpen = false,
  onCloseMobile,
}: StageInspectorProps) {
  useEffect(() => {
    if (!mobileOpen || !onCloseMobile) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseMobile?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const orderedItems = orderedStageItems(stage);
  const activeItem: RoadmapItem | null =
    (selectedItemId ? orderedItems.find((item) => item.id === selectedItemId) : null) ?? null;

  const effort = new Map<keyof typeof activities, number>();
  let total = 0;
  for (const item of orderedItems) {
    const minutes = Math.max(0, item.target_duration_minutes);
    effort.set(item.item_type, (effort.get(item.item_type) ?? 0) + minutes);
    total += minutes;
  }

  const mission = (Array.isArray(missions) ? missions : []).find((entry) => entry.id === stage.mission_id);
  const gateInfo = deriveNodeGateInfo(stage, activeItem, stages, missions);
  const activeMeta = activeItem ? activityMeta(activeItem.item_type) : null;
  const activeBullets = Array.isArray(activeItem?.topic_bullets) ? activeItem.topic_bullets : [];
  const objectives = Array.isArray(stage.learning_objectives) ? stage.learning_objectives : [];

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className={styles.inspectorBackdrop}
          onClick={onCloseMobile}
          aria-label="Close stage inspector"
        />
      )}
      <aside
        className={styles.inspector}
        id="roadmap-inspector"
        data-mobile-open={mobileOpen ? "true" : "false"}
        aria-label="Stage inspector"
        tabIndex={-1}
      >
        <div className={styles.inspectorHeaderBar}>
          <div className={styles.kicker}>
            <span>Module {stage.order_index}</span>
            {mission && (
              <span className={styles.trackTag}>
                {mission.is_bonus_reward ? "Bonus Elective" : trackLabel(mission.track_key)}
              </span>
            )}
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className={styles.inspectorClose}
              aria-label="Close inspector drawer"
            >
              ✕
            </button>
          )}
        </div>

        <header className={styles.inspectorHead}>
          <div className={styles.inspectorBadgeRow}>
            {activeMeta && activeItem ? (
              <span className={styles.nodeKindChip} data-activity={activeItem.item_type}>
                {activeMeta.shortLabel}
                {activeMeta.chipNote ? ` · ${activeMeta.chipNote}` : ""}
              </span>
            ) : (
              <span className={styles.nodeKindChip} data-activity="module">
                Module Overview
              </span>
            )}
            <span className={styles.durationPill}>
              {durationLabel(activeItem ? activeItem.target_duration_minutes : total)}
            </span>
          </div>

          <h3 aria-live="polite">{activeItem ? activeItem.title : stage.title}</h3>
          {activeItem ? (
            <p className={styles.inspectorContext}>
              Part of Module {stage.order_index}: {stage.title}
              {onSelectItem && (
                <button
                  type="button"
                  onClick={() => onSelectItem(null)}
                  className={styles.overviewResetBtn}
                >
                  View module summary
                </button>
              )}
            </p>
          ) : (
            mission && <p className={styles.inspectorContext}>{mission.title}</p>
          )}
        </header>

        {activeItem?.assignment_prompt && (
          <section>
            <h4>{activeItem.item_type === "capstone" ? "Capstone brief" : activeItem.item_type === "project" ? "Milestone project brief" : "Homework prompt"}</h4>
            <p className={styles.promptCard}>{activeItem.assignment_prompt}</p>
          </section>
        )}

        {activeBullets.length > 0 && (
          <section>
            <h4>Topic coverage</h4>
            <ul className={styles.bulletGrid}>
              {activeBullets.map((bullet, idx) => (
                <li key={idx}>{bullet}</li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h4>Prerequisites &amp; progression gates</h4>
          <ul className={styles.ruleList}>
            {gateInfo.prerequisites.map((rule, idx) => (
              <li key={`pre-${idx}`} className={styles.rulePrereq}>
                <span>Prerequisite</span>
                {rule}
              </li>
            ))}
            {gateInfo.gateRules.map((rule, idx) => (
              <li key={`gate-${idx}`} className={styles.ruleGate}>
                <span>Gate rule</span>
                {rule}
              </li>
            ))}
          </ul>
        </section>

        {objectives.length > 0 && (
          <section>
            <h4>Module learning objectives</h4>
            <ul className={styles.objectives}>
              {objectives.map((objective, i) => (
                <li key={i}>{objective}</li>
              ))}
            </ul>
          </section>
        )}

        {total > 0 && (
          <section>
            <h4>
              Effort allocation <span>{durationLabel(total)}</span>
            </h4>
            <div className={styles.effortBar} aria-hidden="true">
              {Array.from(effort, ([type, minutes]) => (
                <span key={type} data-activity={type} style={{ width: `${(minutes / total) * 100}%` }} />
              ))}
            </div>
            <dl className={styles.legend}>
              {Array.from(effort, ([type, minutes]) => (
                <div key={type}>
                  <dt>
                    <i data-activity={type} />
                    {activities[type]}
                  </dt>
                  <dd>{durationLabel(minutes)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section>
          <h4>
            Module sequence <span>{orderedItems.length} steps</span>
          </h4>
          {orderedItems.length ? (
            <ol className={styles.inspectorSequence}>
              {orderedItems.map((item) => {
                const meta = activityMeta(item.item_type);
                const isSelected = activeItem?.id === item.id;
                const isInterleavedAssignment = item.item_type === "assignment";
                return (
                  <li
                    key={item.id}
                    data-activity={item.item_type}
                    data-interleaved={isInterleavedAssignment ? "true" : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectItem?.(item.id)}
                      aria-pressed={isSelected}
                      className={styles.sequenceButton}
                    >
                      <span className={styles.sequenceMeta}>
                        <span data-activity={item.item_type}>{meta.shortLabel}</span>
                        <span>{durationLabel(item.target_duration_minutes)}</span>
                      </span>
                      <span className={styles.sequenceTitle}>{item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className={styles.empty}>Lessons for this module are being prepared.</p>
          )}
        </section>

        <footer className={styles.inspectorCta}>
          {enrolled ? (
            <Link
              href={`/courses/${encodeURIComponent(courseSlug)}`}
              className={styles.workspaceCta}
            >
              Continue in Workspace <span aria-hidden="true">↗</span>
            </Link>
          ) : (
            <EnrollButton slug={courseSlug} enrolled={false} slotsFull={slotsFull} className="w-full" />
          )}
        </footer>
      </aside>
    </>
  );
}
