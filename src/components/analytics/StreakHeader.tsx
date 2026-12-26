import type { StreakSummary } from "./types";
import styles from "./analytics.module.css";

export function StreakHeader({ streak }: { streak: StreakSummary }) {
  return (
    <section className={styles.streakGrid} aria-label="Daily rhythm summary">
      <div className={`${styles.statCard} ${styles.statStreak}`}>
        <p className={styles.statLabel}>Current streak</p>
        <p className={styles.statValue}>{streak.current_streak}</p>
        <p className={styles.statHint}>
          {streak.current_streak === 1 ? "class evening" : "class evenings"} in a row. Rest days don&apos;t end it
        </p>
      </div>
      <div className={styles.statCard}>
        <p className={styles.statLabel}>Longest streak</p>
        <p className={styles.statValue}>{streak.longest_streak}</p>
        <p className={styles.statHint}>
          {streak.longest_streak === 1 ? "class evening" : "class evenings"}, your best
        </p>
      </div>
      <div className={`${styles.statCard} ${styles.statGems}`}>
        <p className={styles.statLabel}>Gems balance</p>
        <p className={styles.statValue}>{streak.gems_balance}</p>
        <p className={styles.statHint}>20 Gems open tomorrow&apos;s class 2 or 3 hours early</p>
      </div>
    </section>
  );
}
