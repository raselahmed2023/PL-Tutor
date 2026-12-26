"use client";

import { formatOpening } from "@/components/analytics/format";
import type { WorkspaceItem, WorkspaceModule } from "./types";
import { interleaveCurriculumItems } from "@/lib/curriculum";
import styles from "./workspace.module.css";

export interface RightSyllabusRailProps {
  modules: WorkspaceModule[];
  timeZone: string;
  searching?: boolean;
  activeItemId?: string | null;
  onSelectItem?: (itemId: string) => void;
}

function itemTypeLabel(item: WorkspaceItem) {
  return item.itemType === "assignment" ? "homework, optional" : item.itemType.replaceAll("_", " ");
}

function lockBadgeLabel(item: WorkspaceItem, timeZone: string) {
  if (item.unlocked) return null;
  if (item.lockReason) return item.lockReason;
  return item.itemType === "class" || item.itemType === "conceptual_session" ? `Opens ${formatOpening(item.unlockAt, timeZone)}` : "Locked";
}

export function RightSyllabusRail({ modules, activeItemId, onSelectItem, searching, timeZone }: RightSyllabusRailProps) {
  const missionGroups: Array<{ key: string; title: string; modules: WorkspaceModule[] }> = [];
  for (const unit of modules) {
    const key = unit.missionId ?? "course";
    let group = missionGroups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, title: unit.missionTitle ?? "Course Syllabus", modules: [] };
      missionGroups.push(group);
    }
    group.modules.push(unit);
  }

  return (
    <nav className={styles.rail} aria-label="Course syllabus">
      {missionGroups.map((group) => (
        <details key={group.key} className={styles.missionGroup} open={searching || group.modules.some(unit => unit.items.some(item => item.id === activeItemId))}>
          <summary className={styles.missionTitle}>{group.title}</summary>
          {group.modules.map((module) => (
            <details key={module.id} className={styles.module} data-module-id={module.id} open={searching || module.items.some(item => item.id === activeItemId)}>
              <summary className={styles.moduleHeader}>
                <span className={styles.moduleHeaderTitleRow}>
                  <span className={styles.moduleTitleText}>{module.title} {module.quizPassed && "✓"}</span>
                </span>
                {module.lockReason && (
                  <span className={styles.lockBadge}>{module.lockReason}</span>
                )}
              </summary>
              <ol className={styles.items}>
                {interleaveCurriculumItems(module.items).map((item) => {
                  const badge = lockBadgeLabel(item, timeZone);
                  const locked = !item.unlocked;
                  return (
                    <li key={item.id}>
                      {item.afterRest && <p className={styles.restDays}>Two rest days</p>}
                      <button
                        type="button"
                        className={styles.itemButton}
                        aria-current={activeItemId === item.id ? "true" : undefined}
                        disabled={locked}
                        data-locked={locked ? "true" : undefined}
                        data-lock-reason={item.lockReason ?? undefined}
                        title={item.lockReason ?? undefined}
                        onClick={() => {
                          if (!locked) onSelectItem?.(item.id);
                        }}
                      >
                        <span className={styles.itemTitleText}>{item.title}</span>
                        <span className={styles.itemMetaRow}>
                          <span className={styles.kicker}>{itemTypeLabel(item)}</span>
                          {item.required && <span className={styles.kicker}>required</span>}
                          {badge && <span className={styles.lockBadge}>{badge}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </details>
          ))}
        </details>
      ))}
    </nav>
  );
}

export default RightSyllabusRail;
