"use client";

import { useState } from "react";
import { trackLabel } from "@/lib/tracks";
import { durationLabel, StageInspector } from "./StageInspector";
import {
  activityMeta,
  orderedStageItems,
  partitionRoadmapGroups,
  trackOfGroup,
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
  { type: "assignment", label: "Homework Gate" },
  { type: "quiz", label: "Quiz (90% · 20m)" },
  { type: "project", label: "Milestone Project" },
  { type: "capstone", label: "Final Capstone" },
  { type: "mock_interview", label: "Mock Interview" },
];

function ModuleFlowCard({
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
  const totalMinutes = orderedItems.reduce(
    (sum, item) => sum + Math.max(0, item.target_duration_minutes),
    0,
  );
  const isStageActive = selectedStageId === stage.id && !selectedItemId;
  const hasChildActive =
    selectedStageId === stage.id &&
    Boolean(selectedItemId && orderedItems.some((item) => item.id === selectedItemId));

  return (
    <article
      className={styles.moduleFlowCard}
      data-selected={isStageActive || hasChildActive ? "true" : "false"}
      data-track={trackKey}
    >
      <button
        type="button"
        aria-pressed={isStageActive}
        aria-controls="roadmap-inspector"
        onClick={() => onSelectStage(stage.id)}
        className={styles.moduleTrigger}
      >
        <span className={styles.moduleTopRow}>
          <span className={styles.moduleTag}>Module {String(stage.order_index).padStart(2, "0")}</span>
          {trackBadge && <span className={styles.moduleTrackPill}>{trackBadge}</span>}
          <span className={styles.moduleDuration}>{durationLabel(totalMinutes)}</span>
        </span>
        <span className={styles.moduleCardTitle}>
          <span>{stage.title}</span>
          <span aria-hidden="true" className={styles.nodeArrow}>
            ↗
          </span>
        </span>
      </button>

      {orderedItems.length > 0 && (
        <ol className={styles.itemChain} aria-label={`${stage.title} activities`}>
          {orderedItems.map((item, idx) => {
            const meta = activityMeta(item.item_type);
            const isSelected = selectedStageId === stage.id && selectedItemId === item.id;
            const prev = idx > 0 ? orderedItems[idx - 1] : null;
            const isInterleavedAssignment =
              item.item_type === "assignment" &&
              (prev?.item_type === "class" || prev?.item_type === "conceptual_session");

            return (
              <li
                key={item.id}
                className={styles.itemNodeRow}
                data-activity={item.item_type}
                data-interleaved={isInterleavedAssignment ? "true" : undefined}
              >
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-controls="roadmap-inspector"
                  onClick={() => onSelectItem(stage.id, item.id)}
                  className={styles.itemNodeButton}
                  data-activity={item.item_type}
                >
                  <span className={styles.itemNodeTop}>
                    <span className={styles.itemTypeChip} data-activity={item.item_type}>
                      {isInterleavedAssignment && (
                        <span aria-hidden="true" className={styles.chainArrow}>
                          ↳
                        </span>
                      )}
                      {meta.shortLabel}
                    </span>
                    <span className={styles.itemMetaRight}>
                      {item.item_type === "quiz" && (
                        <span className={styles.gateBadge}>90% gate</span>
                      )}
                      <span className={styles.itemTime}>
                        {durationLabel(item.target_duration_minutes)}
                      </span>
                    </span>
                  </span>
                  <span className={styles.itemNodeTitle}>{item.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </article>
  );
}

function SpineBranchConnector({ side }: { side: "left" | "right" }) {
  return (
    <div className={styles.spineJunction} data-side={side} aria-hidden="true">
      <svg className={styles.branchConnectorSvg} viewBox="0 0 64 24" preserveAspectRatio="none">
        <line x1="0" y1="12" x2="32" y2="12" className={`${styles.dashedConnectorLine} ${styles.branchLineLeft}`} />
        <line x1="32" y1="12" x2="64" y2="12" className={`${styles.dashedConnectorLine} ${styles.branchLineRight}`} />
        <circle cx="32" cy="12" r="5" className={styles.spineDotOuter} />
        <circle cx="32" cy="12" r="2.5" className={styles.spineDotInner} />
      </svg>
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
    const isSingleCentered = centerSingleFinale && stages.length === 1;

    return (
      <section className={styles.missionFlow} key={mission?.id ?? "flat"}>
        <svg className={styles.centerSpineSvg} viewBox="0 0 8 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="4" y1="0" x2="4" y2="100" className={styles.spineTrackSlate} />
          <line x1="4" y1="0" x2="4" y2="100" className={styles.spineTrackGlow} />
        </svg>

        {mission && (
          <div className={styles.missionAnchor}>
            <span className={styles.missionPill}>
              <span className={styles.missionTrackDot} />
              <span>{mission.title}</span>
              <span className={styles.missionCount}>
                {stages.length} {stages.length === 1 ? "module" : "modules"}
              </span>
            </span>
          </div>
        )}

        {stages.length === 0 ? (
          <p className={styles.emptyCentered}>Modules for this mission are being prepared.</p>
        ) : isSingleCentered ? (
          <div className={styles.centeredFinaleSlot}>
            <ModuleFlowCard
              stage={stages[0]}
              trackKey={trackKey}
              selectedStageId={selectedStageId}
              selectedItemId={selectedItemId}
              onSelectStage={onSelectStage}
              onSelectItem={onSelectItem}
              trackBadge="Shared Finale"
            />
          </div>
        ) : (
          <div className={styles.spineRows}>
            {stages.map((stage, index) => {
              const side: "left" | "right" = index % 2 === 0 ? "left" : "right";
              return (
                <div className={styles.spineRow} data-side={side} key={stage.id}>
                  <div className={styles.spineLeftSlot}>
                    {side === "left" && (
                      <ModuleFlowCard
                        stage={stage}
                        trackKey={trackKey}
                        selectedStageId={selectedStageId}
                        selectedItemId={selectedItemId}
                        onSelectStage={onSelectStage}
                        onSelectItem={onSelectItem}
                      />
                    )}
                  </div>
                  <SpineBranchConnector side={side} />
                  <div className={styles.spineRightSlot}>
                    {side === "right" && (
                      <ModuleFlowCard
                        stage={stage}
                        trackKey={trackKey}
                        selectedStageId={selectedStageId}
                        selectedItemId={selectedItemId}
                        onSelectStage={onSelectStage}
                        onSelectItem={onSelectItem}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  });
}

export function InteractiveRoadmapCanvas({
  roadmap,
  enrolled = false,
  slotsFull = false,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const stages = Array.isArray(roadmap.stages) ? roadmap.stages : [];
  const missions = Array.isArray(roadmap.missions) ? roadmap.missions : [];
  const activeStage = stages.find((candidate) => candidate.id === selectedStageId) ?? initialStage;
  const allItems = stages.flatMap((stage) => (Array.isArray(stage.items) ? stage.items : []));
  const classCount = allItems.filter(
    (item) => item.item_type === "class" || item.item_type === "conceptual_session",
  ).length;
  const quizCount = allItems.filter((item) => item.item_type === "quiz").length;

  function openMobileInspectorIfSmallViewport() {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 960px)").matches) {
      setMobileOpen(true);
    }
  }

  function handleSelectStage(stageId: string) {
    setSelectedStageId(stageId);
    setSelectedItemId(null);
    openMobileInspectorIfSmallViewport();
  }

  function handleSelectItem(stageId: string, itemId: string) {
    setSelectedStageId(stageId);
    setSelectedItemId(itemId);
    openMobileInspectorIfSmallViewport();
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
                <path d="M200 0 V24 C200 36 100 26 100 58" className={styles.forkCurveGlow} />
                <path d="M200 0 V24 C200 36 300 26 300 58" className={styles.forkCurveGlowDashed} />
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
                              <p className={styles.branchMissionLabel}>{group.mission.title}</p>
                            )}
                            <ol className={styles.branchStageList}>
                              {group.stages.map((stage) => (
                                <li key={stage.id} className={styles.branchStageItem}>
                                  <span className={styles.branchTick} aria-hidden="true" />
                                  <ModuleFlowCard
                                    stage={stage}
                                    trackKey={track}
                                    selectedStageId={activeStage?.id}
                                    selectedItemId={selectedItemId}
                                    onSelectStage={handleSelectStage}
                                    onSelectItem={handleSelectItem}
                                    trackBadge={sideLetter}
                                  />
                                </li>
                              ))}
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
                <path d="M100 0 C100 32 200 22 200 58" className={styles.forkCurveGlow} />
                <path d="M300 0 C300 32 200 22 200 58" className={styles.forkCurveGlowDashed} />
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
                  {group.mission && <h4 className={styles.missionTitle}>{group.mission.title}</h4>}
                  <div className={styles.bonusGrid}>
                    {group.stages.map((stage) => (
                      <ModuleFlowCard
                        key={stage.id}
                        stage={stage}
                        trackKey="bonus"
                        selectedStageId={activeStage?.id}
                        selectedItemId={selectedItemId}
                        onSelectStage={handleSelectStage}
                        onSelectItem={handleSelectItem}
                        trackBadge="Bonus"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {activeStage && (
        <StageInspector
          courseSlug={roadmap.course.slug}
          stage={activeStage}
          selectedItemId={selectedItemId}
          onSelectItem={setSelectedItemId}
          stages={stages}
          missions={missions}
          enrolled={enrolled}
          slotsFull={slotsFull}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />
      )}

      {activeStage && !mobileOpen && (
        <div className={styles.mobileInspectorTriggerBar}>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={styles.mobileInspectorTrigger}
          >
            <span>Inspect Module {activeStage.order_index}</span>
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      )}
    </div>
  );
}
