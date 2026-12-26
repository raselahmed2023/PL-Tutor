import { redirect } from "next/navigation";
import { pageMetadata } from "@/lib/site";
import { normalizeTrackingNumber } from "@/server/verification";
import styles from "./verify.module.css";

export const metadata = pageMetadata("Verify a certificate", "Look up a PL Academy certificate by its tracking number.", "/verify");

export default async function Page({ searchParams }: PageProps<"/verify">) {
  const { track } = await searchParams;
  const tracking = typeof track === "string" && normalizeTrackingNumber(track);
  if (tracking) redirect(`/verify/${encodeURIComponent(tracking)}`);
  const invalid = track !== undefined;
  return (
    <main className={styles.lookup}>
      <h1>Verify a certificate</h1>
      <p>Enter the tracking number printed on the certificate to view its academic record.</p>
      <form method="get" action="/verify" className={styles.form} data-allow-copy="true">
        <label htmlFor="tracking-number">Tracking number</label>
        <div>
          <input
            id="tracking-number"
            name="track"
            type="text"
            required
            maxLength={128}
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="e.g., PLA-2026-DEMO-00101"
            defaultValue={typeof track === "string" ? track : ""}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "tracking-error" : undefined}
          />
          <button type="submit">Verify Certificate</button>
        </div>
        {invalid && (
          <p id="tracking-error" role="alert">Use the full tracking number, including its hyphens.</p>
        )}
      </form>
    </main>
  );
}
