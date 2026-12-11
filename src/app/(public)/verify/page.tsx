import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcademyEmblem } from "@/components/layout/AcademyEmblem";
import { normalizeTrackingNumber } from "@/server/verification";
import styles from "./verify.module.css";

export const metadata: Metadata = { title: "Verify a certificate · PL Academy" };

export default async function Page({ searchParams }: { searchParams: Promise<{ track?: string | string[] }> }) {
  const { track } = await searchParams;
  const tracking = typeof track === "string" && normalizeTrackingNumber(track);
  if (tracking) redirect(`/verify/${encodeURIComponent(tracking)}`);
  const invalid = track !== undefined;
  return (
    <main className={styles.lookup}>
      <AcademyEmblem className={styles.emblem} />
      <p className={styles.wordmark}>PL Academy <span>Professional Education</span></p>
      <h1>Verify a certificate</h1>
      <p>Enter the tracking number printed on the certificate to view its academic record.</p>
      <form method="get" action="/verify" className={styles.form} data-allow-copy="true">
        <label htmlFor="tracking-number">Tracking number</label>
        <div>
          <input id="tracking-number" name="track" type="text" required maxLength={128}
            spellCheck={false} autoCapitalize="characters" placeholder="PLA-2026-DSA-00482"
            defaultValue={typeof track === "string" ? track : ""}
            aria-invalid={invalid || undefined} aria-describedby={invalid ? "tracking-error" : undefined} />
          <button type="submit">Verify</button>
        </div>
        {invalid && <p id="tracking-error" role="alert">Use the full tracking number, including its hyphens.</p>}
      </form>
    </main>
  );
}
