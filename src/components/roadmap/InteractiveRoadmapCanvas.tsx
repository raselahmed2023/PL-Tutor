"use client";

import { useState } from "react";
import { trackLabel } from "@/lib/tracks";
import {
  formatItemGist,
  formatMissionGist,
  formatModuleGist,
  orderedStageItems,
  partitionRoadmapGroups,
  trackOfGroup,
  type RoadmapItem,
  type StageGroup,
} from "./roadmap-flow";
import type { PublicRoadmap, RoadmapStage } from "./types";
import styles from "./roadmap.module.css";

export interface InteractiveRoadmapCanvasProps {
  roadmap: PublicRoadmap;
  enrolled?: boolean;
  slotsFull?: boolean;
  embedded?: boolean;
  eyebrow?: string;
  heading?: string;
}

const LEGEND_ITEMS: ReadonlyArray<{ type: string; label: string }> = [
  { type: "class", label: "Class" },
  { type: "conceptual_session", label: "Conceptual" },
  { type: "assignment", label: "Homework" },
  { type: "quiz", label: "Quiz (90%)" },
  { type: "project", label: "Project" },
  { type: "capstone", label: "Capstone" },
  { type: "mock_interview", label: "Mock" },
];

function NodeTypeIcon({ itemType }: { itemType: string }) {
  switch (itemType) {
    case "class":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
          <path d="M3 2.2v7.6L10 6 3 2.2Z" />
        </svg>
      );
    case "conceptual_session":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" />
        </svg>
      );
    case "assignment":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <rect x="2" y="2" width="8" height="8" rx="1.5" />
          <path d="M4.2 6.1 5.5 7.4 8 4.6" />
        </svg>
      );
    case "quiz":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
          <path d="M6.8 1 2.5 6.8h3.1L5.1 11l4.4-5.8H6.4L6.8 1Z" />
        </svg>
      );
    case "project":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
          <path d="M6 1.5 10.5 4 6 6.5 1.5 4Z" />
          <path d="M1.5 6.2 6 8.7l4.5-2.5M1.5 8.4 6 10.9l4.5-2.5" />
        </svg>
      );
    case "capstone":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
          <path d="M6 1.2 7.4 4.1l3.2.5-2.3 2.2.6 3.2L6 8.5 3.1 10l.6-3.2L1.4 4.6l3.2-.5L6 1.2Z" />
        </svg>
      );
    case "mock_interview":
      return (
        <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
          <rect x="4.3" y="1.5" width="3.4" height="5.4" rx="1.7" />
          <path d="M2.6 5.6a3.4 3.4 0 0 0 6.8 0M6 9v2" />
        </svg>
      );
    default:
      return <span className={styles.topicDotFallback} aria-hidden="true" />;
  }
}

function TopicNodePill({
  item,
  stageId,
  selected,
  onSelect,
}: {
  item: RoadmapItem;
  stageId: string;
  selected: boolean;
  onSelect: (stageId: string, itemId: string) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      title={item.title}
      onClick={() => onSelect(stageId, item.id)}
      className={styles.topicPillBtn}
      data-activity={item.item_type}
    >
      <span className={styles.topicPillIcon} data-activity={item.item_type} aria-hidden="true">
        <NodeTypeIcon itemType={item.item_type} />
      </span>
      <span className={styles.topicPillText}>{formatItemGist(item)}</span>
    </button>
  );
}

function SpineBranchConnector({ side }: { side: "left" | "right" }) {
  return (
    <div className={styles.spineJunction} data-side={side} aria-hidden="true">
      <svg className={styles.branchConnectorSvg} viewBox="0 0 88 38" preserveAspectRatio="none">
        <path
          d="M 44 2 C 44 17, 26 19, 0 19"
          pathLength={100}
          className={`${styles.dashedCurveConnector} ${styles.branchLineLeft}`}
        />
        <path
          d="M 44 2 C 44 17, 62 19, 88 19"
          pathLength={100}
          className={`${styles.dashedCurveConnector} ${styles.branchLineRight}`}
        />
        <circle cx="44" cy="19" r="5" className={styles.spineDotOuter} />
        <circle cx="44" cy="19" r="2.2" className={styles.spineDotInner} />
      </svg>
    </div>
  );
}

function ModuleBranchSection({
  stage,
  trackKey,
  selectedStageId,
  selectedItemId,
  onSelectStage,
  onSelectItem,
  trackBadge,
}: {
  stage: RoadmapStage;
  trackKey: string;
  selectedStageId?: string;
  selectedItemId?: string | null;
  onSelectStage: (stageId: string) => void;
  onSelectItem: (stageId: string, itemId: string) => void;
  trackBadge?: string;
}) {
  const orderedItems = orderedStageItems(stage);
  const { badge, gist } = formatModuleGist(stage.title, stage.order_index);
  const isStageActive = selectedStageId === stage.id && !selectedItemId;
  const hasChildActive =
    selectedStageId === stage.id &&
    Boolean(selectedItemId && orderedItems.some((item) => item.id === selectedItemId));

  return (
    <div className={styles.moduleCluster} data-track={trackKey}>
      <div className={styles.moduleSpineAnchor}>
        <button
          type="button"
          aria-pressed={isStageActive}
          title={stage.title}
          onClick={() => onSelectStage(stage.id)}
          className={styles.modulePillBtn}
          data-selected={isStageActive || hasChildActive ? "true" : "false"}
        >
          <span className={styles.modulePillCode}>{badge}</span>
          <span className={styles.modulePillTitle}>{gist}</span>
          {trackBadge && <span className={styles.moduleTrackPill}>{trackBadge}</span>}
        </button>
      </div>

      {orderedItems.length > 0 && (
        <ol className={styles.spineRows} aria-label={`${stage.title} topics`}>
          {orderedItems.map((item, index) => {
            const side: "left" | "right" = index % 2 === 0 ? "left" : "right";
            const isSelected = selectedStageId === stage.id && selectedItemId === item.id;

            return (
              <li className={styles.spineRow} data-side={side} key={item.id}>
                <div className={styles.spineLeftSlot}>
                  {side === "left" && (
                    <TopicNodePill
                      item={item}
                      stageId={stage.id}
                      selected={isSelected}
                      onSelect={onSelectItem}
                    />
                  )}
                </div>
                <SpineBranchConnector side={side} />
                <div className={styles.spineRightSlot}>
                  {side === "right" && (
                    <TopicNodePill
                      item={item}
                      stageId={stage.id}
                      selected={isSelected}
                      onSelect={onSelectItem}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function LinearMissionSpine({
  groups,
  selectedStageId,
  selectedItemId,
  onSelectStage,
  onSelectItem,
  centerSingleFinale = false,
}: {
  groups: StageGroup[];
  selectedStageId?: string;
  selectedItemId?: string | null;
  onSelectStage: (stageId: string) => void;
  onSelectItem: (stageId: string, itemId: string) => void;
  centerSingleFinale?: boolean;
}) {
  return groups.map((group) => {
    const { mission, stages } = group;
    const trackKey = trackOfGroup(group);
    const missionLabel = mission ? formatMissionGist(mission.title) : null;

    return (
      <section className={styles.missionFlow} key={mission?.id ?? "flat"}>
        <svg className={styles.centerSpineSvg} viewBox="0 0 8 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="4" y1="0" x2="4" y2="100" className={styles.spineTrackSlate} />
          <line x1="4" y1="0" x2="4" y2="100" pathLength={100} className={styles.spineTrackGlow} />
        </svg>

        {mission && missionLabel && (
          <div className={styles.missionAnchor} title={mission.title}>
            <span className={styles.missionPill}>
              <span className={styles.missionTrackDot} />
              {missionLabel.prefix && (
                <span className={styles.missionPrefix}>{missionLabel.prefix}</span>
              )}
              <span>{missionLabel.gist}</span>
              <span className={styles.missionCount}>
                {stages.length} {stages.length === 1 ? "mod" : "mods"}
              </span>
            </span>
          </div>
        )}

        {stages.length === 0 ? (
          <p className={styles.emptyCentered}>Modules for this mission are being prepared.</p>
        ) : (
          <div className={styles.missionStageStack}>
            {stages.map((stage) => (
              <ModuleBranchSection
                key={stage.id}
                stage={stage}
                trackKey={trackKey}
                selectedStageId={selectedStageId}
                selectedItemId={selectedItemId}
                onSelectStage={onSelectStage}
                onSelectItem={onSelectItem}
                trackBadge={centerSingleFinale && stages.length === 1 ? "Shared Finale" : undefined}
              />
            ))}
          </div>
        )}
      </section>
    );
  });
}

export function InteractiveRoadmapCanvas({
  roadmap,
  embedded = false,
  eyebrow = "CURRICULUM FLOW",
  heading = "Interactive curriculum roadmap",
}: InteractiveRoadmapCanvasProps) {
  const { hasFork, branchTracks, foundationGroups, trackGroups, finaleGroups, bonusGroups } =
    partitionRoadmapGroups(roadmap);

  const initialStage =
    [
      ...foundationGroups,
      ...branchTracks.flatMap((track) => trackGroups[track] ?? []),
      ...finaleGroups,
      ...bonusGroups,
    ].find((group) => group.stages.length)?.stages[0];

  const [selectedStageId, setSelectedStageId] = useState(initialStage?.id);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const stages = Array.isArray(roadmap.stages) ? roadmap.stages : [];
  const activeStage = stages.find((candidate) => candidate.id === selectedStageId) ?? initialStage;
  const allItems = stages.flatMap((stage) => (Array.isArray(stage.items) ? stage.items : []));
  const classCount = allItems.filter(
    (item) => item.item_type === "class" || item.item_type === "conceptual_session",
  ).length;
  const quizCount = allItems.filter((item) => item.item_type === "quiz").length;

  function handleSelectStage(stageId: string) {
    setSelectedStageId(stageId);
    setSelectedItemId(null);
  }

  function handleSelectItem(stageId: string, itemId: string) {
    setSelectedStageId(stageId);
    setSelectedItemId(itemId);
  }

  return (
    <div className={styles.workspace} data-embedded={embedded ? "true" : undefined}>
      <section className={styles.graph} aria-labelledby="curriculum-heading">
        <div className={styles.graphHeader}>
          <div>
            <p className={styles.graphEyebrow}>{eyebrow}</p>
            <h2 id="curriculum-heading">{heading}</h2>
          </div>
          <span className={styles.graphSummary}>
            {stages.length} {stages.length === 1 ? "module" : "modules"} · {classCount}{" "}
            {classCount === 1 ? "session" : "sessions"} · {quizCount}{" "}
            {quizCount === 1 ? "quiz" : "quizzes"}
          </span>
        </div>

        <ul className={styles.legendStrip} aria-label="Node types">
          {LEGEND_ITEMS.map((entry) => (
            <li key={entry.type} data-activity={entry.type}>
              <i aria-hidden="true" data-activity={entry.type} />
              {entry.label}
            </li>
          ))}
        </ul>

        {stages.length === 0 && (
          <p className={styles.empty}>The curriculum outline is being prepared.</p>
        )}

        <LinearMissionSpine
          groups={foundationGroups}
          selectedStageId={activeStage?.id}
          selectedItemId={selectedItemId}
          onSelectStage={handleSelectStage}
          onSelectItem={handleSelectItem}
        />

        {hasFork && (
          <section className={styles.dualTrackSection} aria-label="Specialization tracks">
            <div className={styles.forkHeader}>
              <svg className={styles.forkSvg} viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">
                <path d="M200 0 V24 C200 36 100 26 100 58" className={styles.forkCurveSlate} />
                <path d="M200 0 V24 C200 36 300 26 300 58" className={styles.forkCurveSlate} />
                <path d="M200 0 V24 C200 36 100 26 100 58" pathLength={100} className={styles.forkCurveGlow} />
                <path d="M200 0 V24 C200 36 300 26 300 58" pathLength={100} className={styles.forkCurveGlowDashed} />
                <circle cx="200" cy="18" r="5" className={styles.spineDotOuter} />
                <circle cx="200" cy="18" r="2.5" className={styles.spineDotInner} />
              </svg>
              <span className={styles.forkBadge}>Dual-Track Specialization Fork</span>
            </div>

            <div className={styles.forkTracks}>
              {branchTracks.map((track, trackIdx) => {
                const branchGroups = trackGroups[track] ?? [];
                const sideLetter = trackIdx === 0 ? "Track A" : "Track B";
                return (
                  <div
                    className={styles.branchLane}
                    data-track-lane={trackIdx === 0 ? "a" : "b"}
                    key={track}
                  >
                    <header className={styles.branchHeader}>
                      <span className={styles.branchPill}>{sideLetter}</span>
                      <h3>{trackLabel(track)}</h3>
                    </header>

                    <div className={styles.branchBody}>
                      {branchGroups.length ? (
                        branchGroups.map((group) => (
                          <div className={styles.branchMissionBlock} key={group.mission?.id ?? track}>
                            {group.mission && (
                              <p className={styles.branchMissionLabel} title={group.mission.title}>
                                {formatMissionGist(group.mission.title).gist}
                              </p>
                            )}
                            <ol className={styles.branchStageList}>
                              {group.stages.map((stage) => {
                                const modGist = formatModuleGist(stage.title, stage.order_index);
                                const orderedItems = orderedStageItems(stage);
                                const isStageSelected = activeStage?.id === stage.id && !selectedItemId;
                                return (
                                  <li key={stage.id} className={styles.branchStageItem}>
                                    <span className={styles.branchTick} aria-hidden="true" />
                                    <div className={styles.branchCompactModule}>
                                      <button
                                        type="button"
                                        aria-pressed={isStageSelected}
                                        title={stage.title}
                                        onClick={() => handleSelectStage(stage.id)}
                                        className={styles.modulePillBtn}
                                        data-selected={activeStage?.id === stage.id ? "true" : "false"}
                                      >
                                        <span className={styles.modulePillCode}>{modGist.badge}</span>
                                        <span className={styles.modulePillTitle}>{modGist.gist}</span>
                                      </button>
                                      {orderedItems.length > 0 && (
                                        <ul className={styles.branchPillList} aria-label={`${stage.title} topics`}>
                                          {orderedItems.map((item) => (
                                            <li key={item.id}>
                                              <TopicNodePill
                                                item={item}
                                                stageId={stage.id}
                                                selected={activeStage?.id === stage.id && selectedItemId === item.id}
                                                onSelect={handleSelectItem}
                                              />
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                          </div>
                        ))
                      ) : (
                        <p className={styles.empty}>Outline coming soon.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={styles.reconvergeFooter}>
              <svg className={styles.forkSvg} viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">
                <path d="M100 0 C100 32 200 22 200 58" className={styles.forkCurveSlate} />
                <path d="M300 0 C300 32 200 22 200 58" className={styles.forkCurveSlate} />
                <path d="M100 0 C100 32 200 22 200 58" pathLength={100} className={styles.forkCurveGlow} />
                <path d="M300 0 C300 32 200 22 200 58" pathLength={100} className={styles.forkCurveGlowDashed} />
                <circle cx="200" cy="40" r="5" className={styles.spineDotOuter} />
                <circle cx="200" cy="40" r="2.5" className={styles.spineDotInner} />
              </svg>
              <span className={styles.reconvergeBadge}>
                {finaleGroups.length > 0
                  ? "Tracks Reconverge · Shared Finale Capstone"
                  : "Specialization Track Completion · Capstone & Defense"}
              </span>
            </div>
          </section>
        )}

        {finaleGroups.length > 0 && (
          <LinearMissionSpine
            groups={finaleGroups}
            selectedStageId={activeStage?.id}
            selectedItemId={selectedItemId}
            onSelectStage={handleSelectStage}
            onSelectItem={handleSelectItem}
            centerSingleFinale
          />
        )}

        {bonusGroups.length > 0 && (
          <details
            className={styles.bonus}
            open={
              foundationGroups.every((group) => !group.stages.length) &&
              finaleGroups.every((group) => !group.stages.length)
                ? true
                : undefined
            }
          >
            <summary>
              Bonus electives{" "}
              <span className={styles.bonusHint}>
                Included inside enrollment · excluded from the 3-course cap
              </span>
            </summary>
            <div className={styles.bonusList}>
              {bonusGroups.map((group) => (
                <div key={group.mission?.id ?? "bonus"} className={styles.bonusMission}>
                  {group.mission && (
                    <h4 className={styles.missionTitle} title={group.mission.title}>
                      {formatMissionGist(group.mission.title).gist}
                    </h4>
                  )}
                  <div className={styles.bonusGrid}>
                    {group.stages.map((stage) => {
                      const modGist = formatModuleGist(stage.title, stage.order_index);
                      const orderedItems = orderedStageItems(stage);
                      return (
                        <div key={stage.id} className={styles.branchCompactModule}>
                          <button
                            type="button"
                            aria-pressed={activeStage?.id === stage.id && !selectedItemId}
                            title={stage.title}
                            onClick={() => handleSelectStage(stage.id)}
                            className={styles.modulePillBtn}
                            data-selected={activeStage?.id === stage.id ? "true" : "false"}
                          >
                            <span className={styles.modulePillCode}>{modGist.badge}</span>
                            <span className={styles.modulePillTitle}>{modGist.gist}</span>
                          </button>
                          {orderedItems.length > 0 && (
                            <ul className={styles.branchPillList}>
                              {orderedItems.map((item) => (
                                <li key={item.id}>
                                  <TopicNodePill
                                    item={item}
                                    stageId={stage.id}
                                    selected={activeStage?.id === stage.id && selectedItemId === item.id}
                                    onSelect={handleSelectItem}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
      {!embedded && (
        <footer className={styles.contributeBar}>
          <a
            href={`https://github.com/raselahmed2023/PL-Tutor/tree/main/content/courses/${encodeURIComponent(roadmap.course.slug)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.contributeLink}
          >
            Suggest a better video or improve this roadmap on GitHub →
          </a>
        </footer>
      )}
    </div>
  );
}
