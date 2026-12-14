"use client";

import { useState } from "react";
import type { EarlyAccessVault } from "./types";
import { formatLocalDateTime, formatLocalTime } from "./format";
import styles from "./analytics.module.css";

interface GemsEarlyAccessVaultProps {
  vault: EarlyAccessVault;
  gemsBalance: number;
  timeZone: string;
  onRedeemed: () => Promise<void> | void;
}

export function GemsEarlyAccessVault({
  vault,
  gemsBalance,
  timeZone,
  onRedeemed,
}: GemsEarlyAccessVaultProps) {
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function redeem(moduleItemId: string, hours: number) {
    if (pending) return;
    setPending(`${moduleItemId}:${hours}`);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/gems/redeem-early-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module_item_id: moduleItemId, early_unlock_hours: hours }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error?.message ?? "Early access could not be redeemed.");
        return;
      }
      setMessage(
        `Unlocked early — this class now opens ${formatLocalDateTime(result.unlock_at, timeZone)} (${result.early_unlock_hours}h earlier).`,
      );
      await onRedeemed();
    } catch {
      setError("Early access could not be redeemed. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className={`${styles.panel} ${styles.vault}`} aria-label="20-Gem early-access vault">
      <div className={styles.panelHeader}>
        <div>
          <h2 className={styles.panelTitle}>20-Gem early-access vault</h2>
          <p className={styles.panelSub}>
            Pull tomorrow&apos;s 9:00 PM drip forward to 7:00 PM or 6:00 PM. Max one redemption per drip cycle.
          </p>
        </div>
        <span className={styles.vaultBalance}>{gemsBalance} Gems</span>
      </div>

      {vault.items.length === 0 ? (
        <p className={styles.emptyState}>No upcoming locked class to accelerate right now.</p>
      ) : (
        <div className={styles.vaultList}>
          {vault.items.map((item) => {
            const baseUnlock = new Date(item.unlock_at);
            return (
              <div key={item.module_item_id} className={styles.vaultItem}>
                <div>
                  <p className={styles.vaultItemTitle}>{item.title}</p>
                  <p className={styles.vaultMeta}>
                    {item.course_title} · Next drip{" "}
                    {item.early_unlock_hours > 0
                      ? `already pulled forward to ${formatLocalDateTime(item.unlock_at, timeZone)}`
                      : `unlocks ${formatLocalDateTime(item.unlock_at, timeZone)}`}
                  </p>
                </div>

                {item.early_unlock_hours > 0 ? (
                  <span className={`${styles.badge} ${styles.badgeGreen}`}>
                    Early access active · −{item.early_unlock_hours}h
                  </span>
                ) : item.can_redeem ? (
                  <div className={styles.vaultActions}>
                    {vault.hours_options.map((hours) => {
                      const preview = new Date(baseUnlock.getTime() - hours * 60 * 60 * 1000);
                      const key = `${item.module_item_id}:${hours}`;
                      return (
                        <button
                          key={hours}
                          type="button"
                          className={`${styles.button} ${hours === 3 ? styles.buttonAmber : styles.buttonEmerald}`}
                          disabled={pending !== null}
                          onClick={() => void redeem(item.module_item_id, hours)}
                        >
                          {pending === key
                            ? "Unlocking…"
                            : `${formatLocalTime(preview.toISOString(), timeZone)} · −${hours}h (${vault.cost} Gems)`}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className={`${styles.badge} ${styles.badgeAmber}`}>
                    {gemsBalance < vault.cost ? "Need 20 Gems" : "Redeemed for this drip cycle"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {message && <p className={`${styles.notice} ${styles.noticeSuccess}`}>{message}</p>}
      {error && <p className={`${styles.notice} ${styles.noticeError}`}>{error}</p>}
    </section>
  );
}
