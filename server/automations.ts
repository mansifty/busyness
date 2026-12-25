import { db } from "./db";
import { decryptJson } from "./security";
import { computeMetrics } from "../shared/calc";
import { analyzeBusiness } from "./analyst";
import { sendReportEmail } from "./email";
import { getEmailMeta } from "./email";
import { accessFromRow } from "./billing";
import type { BusinessRow } from "./db";
import type { BusinessInput } from "../shared/types";
import type { AnalysisReport } from "../shared/types";

const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

function appOrigin(): string {
  const env = process.env.APP_BASE_URL || process.env.PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, "");
  const port = process.env.PORT || "3000";
  return `http://127.0.0.1:${port}`;
}

export async function runWeeklyReports(): Promise<void> {
  if (!getEmailMeta().emailReady) return;
  let rows: any[] = [];
  try {
    rows = db
      .query(
        `SELECT b.*, u.name AS user_name
         FROM businesses b
         JOIN users u ON u.id = b.user_id
         WHERE b.access_tier IN ('diagnostic', 'retainer')`,
      )
      .all() as any[];
  } catch (error) {
    console.error("[Busyness] Automation list failed:", error);
    return;
  }

  for (const row of rows) {
    try {
      const last = db
        .query("SELECT created_at FROM emails WHERE business_id = ? ORDER BY created_at DESC LIMIT 1")
        .get(row.id) as { created_at: string } | null;
      if (last?.created_at) {
        const age = Date.now() - new Date(last.created_at).getTime();
        if (Number.isFinite(age) && age < SIX_DAYS_MS) continue;
      }

      if (!accessFromRow(row).paid) continue;
      const input = decryptJson<BusinessInput | null>(row.data_enc, null);
      if (!input || !input.contactEmail) continue;
      const report = decryptJson<AnalysisReport | null>(row.analysis_enc, null);
      if (!report) continue;
      const metrics = computeMetrics(input);
      const shareUrl = `${appOrigin()}/share/${row.share_token}`;
      const result = await sendReportEmail({
        row: row as BusinessRow,
        userId: row.user_id,
        advisorName: row.user_name || "Busyness",
        input,
        metrics,
        report,
        shareUrl,
      });
      console.log(`[Busyness] Weekly report for ${input.businessName}: ${result.status}`);
    } catch (error) {
      console.error("[Busyness] Weekly report failed for business", row?.id, error);
    }
  }
}

export function startAutomations(): void {
  // Access never renews without a confirmed payment. This job only sends paid weekly reports.
  // First report run after 2 minutes so startup stays fast and quiet.
  setTimeout(() => {
    runWeeklyReports().catch((error) => console.error("[Busyness] Automation run failed:", error));
  }, 2 * 60 * 1000);
  setInterval(() => {
    runWeeklyReports().catch((error) => console.error("[Busyness] Automation run failed:", error));
  }, 6 * 60 * 60 * 1000);
}