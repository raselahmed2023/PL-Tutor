"use client";

import type { WorkspaceItem, WorkspaceModule } from "./types";
import { interleaveCurriculumItems } from "@/lib/curriculum";
import styles from "./workspace.module.css";

export interface RightSyllabusRailProps {
  modules: WorkspaceModule[];
  activeItemId?: string | null;
  onSelectItem?: (itemId: string) => void;
}

function itemTypeLabel(item: WorkspaceItem) {
  return item.itemType.replaceAll("_", " ");
}

function lockBadgeLabel(item: WorkspaceItem) {
  if (!item.unlocked || item.blockedByHomework) {
    return item.lockReason ?? item.blockedByHomework?.message ?? "Locked";
  }
  return null;
}

export function RightSyllabusRail({ modules, activeItemId, onSelectItem }: RightSyllabusRailProps) {
  const missionGroups: Array<{ key: string; title: string; modules: WorkspaceModule[] }> = [];
  for (const module of modules) {
    const key = module.missionId ?? "course";
    let group = missionGroups.find((entry) => entry.key === key);
    if (!group) {
      group = { key, title: module.missionTitle ?? "Course Syllabus", modules: [] };
      missionGroups.push(group);
    }
    group.modules.push(module);
  }

  return (
    <nav className={styles.rail} aria-label="Course syllabus">
      {missionGroups.map((group) => (
        <section key={group.key} className={styles.missionGroup}>
          <h2 className={styles.missionTitle}>{group.title}</h2>
          {group.modules.map((module) => (
            <div key={module.id} className={styles.module} data-module-id={module.id}>
              <div className={styles.moduleHeader}>
                <h3>{module.title}</h3>
                {module.lockReason && (
                  <span className={styles.lockBadge}>{module.lockReason}</span>
                )}
              </div>
              <ol className={styles.items}>
                {interleaveCurriculumItems(module.items).map((item) => {
                  const badge = lockBadgeLabel(item);
                  const locked = !item.unlocked || !!item.blockedByHomework;
                  return (
                    <li key={item.id}>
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
                        <span>{item.title}</span>
                        <span className={styles.kicker}>{itemTypeLabel(item)}</span>
                        {badge && <span className={styles.lockBadge}>{badge}</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </section>
      ))}
    </nav>
  );
}

export default RightSyllabusRail;
