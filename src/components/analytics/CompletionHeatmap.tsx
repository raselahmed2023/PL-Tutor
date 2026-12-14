"use client";

import { useMemo, useState } from "react";
import type { HeatmapCell } from "./types";
import { formatLocalDate, formatLocalTime } from "./format";
import styles from "./analytics.module.css";

export function CompletionHeatmap({ cells, timeZone }: { cells: HeatmapCell[]; timeZone: string }) {
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const hoveredCell = useMemo(
    () => cells.find((cell) => cell.date === hoveredDate) ?? null,
    [cells, hoveredDate],
  );

  const leadingBlanks = useMemo(() => {
    if (!cells.length) return 0;
    return new Date(`${cells[0].date}T00:00:00Z`).getUTCDay();
  }, [cells]);

  const onTimeDays = cells.filter((cell) => cell.completed_on_time > 0).length;
  const lateDays = cells.filter((cell) => cell.completed_late > 0).length;

  return (
    <section className={styles.panel} aria-label="On-time and late completion heatmap">
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>Completion heatmap</h2>
          <p className={styles.panelSub}>
            {onTimeDays} on-time {onTimeDays === 1 ? "day" : "days"} · {lateDays} late{" "}
            {lateDays === 1 ? "day" : "days"} in the last year
          </p>
        </div>
        <div className={styles.heatmapLegend}>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.cellOnTime}`} /> On time
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.cellLate}`} /> Late
          </span>
          <span className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.cellMixed}`} /> Both
          </span>
        </div>
      </div>

      <div className={styles.heatmapScroll}>
        <div
          className={styles.heatmapGrid}
          role="grid"
          aria-label="Daily completion activity, 53 weeks"
        >
          {Array.from({ length: leadingBlanks }).map((_, index) => (
            <span key={`blank-${index}`} aria-hidden="true" />
          ))}
          {cells.map((cell) => {
            const hasOnTime = cell.completed_on_time > 0;
            const hasLate = cell.completed_late > 0;
            let colorClass = "";
            if (hasOnTime && hasLate) colorClass = styles.cellMixed;
            else if (hasOnTime) colorClass = cell.completed_on_time > 1 ? styles.cellOnTimeStrong : styles.cellOnTime;
            else if (hasLate) colorClass = cell.completed_late > 1 ? styles.cellLateStrong : styles.cellLate;

            const title = cell.events.length
              ? `${formatLocalDate(cell.date)}\n${cell.events
                  .map((event) => `${formatLocalTime(event.completed_at, timeZone)} · ${event.on_time ? "On time" : "Late"} · ${event.title}`)
                  .join("\n")}`
              : `${formatLocalDate(cell.date)} · No completions`;

            return (
              <button
                key={cell.date}
                type="button"
                role="gridcell"
                aria-label={title}
                title={title}
                className={`${styles.cell} ${colorClass}`}
                onMouseEnter={() => setHoveredDate(cell.date)}
                onMouseLeave={() => setHoveredDate((current) => (current === cell.date ? null : current))}
                onFocus={() => setHoveredDate(cell.date)}
                onBlur={() => setHoveredDate((current) => (current === cell.date ? null : current))}
              />
            );
          })}
        </div>
      </div>

      <div className={styles.heatmapInfo} aria-live="polite">
        {hoveredCell ? (
          <>
            <strong>{formatLocalDate(hoveredCell.date)}</strong>
            {hoveredCell.events.length === 0 && <span>No completions logged</span>}
            {hoveredCell.events.map((event) => (
              <span key={`${event.item_id}-${event.completed_at}`} className={styles.heatmapEvent}>
                <span className={event.on_time ? styles.eventOnTime : styles.eventLate}>
                  {formatLocalTime(event.completed_at, timeZone)}
                </span>
                <span>
                  {event.on_time ? "On time" : "Late"} · {event.title}
                </span>
              </span>
            ))}
          </>
        ) : (
          <span>Hover a square to see completion timestamps.</span>
        )}
      </div>
    </section>
  );
}
