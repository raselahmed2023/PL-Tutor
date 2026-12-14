import type { StreakSummary } from "./types";
import styles from "./analytics.module.css";

export function StreakHeader({ streak }: { streak: StreakSummary }) {
  return (
    <section className={styles.streakGrid} aria-label="Daily rhythm summary">
      <div className={`${styles.statCard} ${styles.statStreak}`}>
        <p className={styles.statLabel}>Current streak</p>
        <p className={styles.statValue}>{streak.current_streak}</p>
        <p className={styles.statHint}>
          {streak.current_streak === 1 ? "day" : "days"} of on-time classes
        </p>
      </div>
      <div className={styles.statCard}>
        <p className={styles.statLabel}>Longest streak</p>
        <p className={styles.statValue}>{streak.longest_streak}</p>
        <p className={styles.statHint}>
          {streak.longest_streak === 1 ? "day" : "days"} personal record
        </p>
      </div>
      <div className={`${styles.statCard} ${styles.statGems}`}>
        <p className={styles.statLabel}>Gems balance</p>
        <p className={styles.statValue}>{streak.gems_balance}</p>
        <p className={styles.statHint}>20 Gems pull the next 9:00 PM drip forward</p>
      </div>
    </section>
  );
}
