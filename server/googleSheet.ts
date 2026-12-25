import "./env";

export interface SheetClient {
  id: string;
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  sector: string;
  country: string;
  currency: string;
  website: string;
  description: string;
  accessTier: string;
  planName: string;
  paidAt: string;
  expiresAt: string;
  autoRenew: boolean;
  createdAt: string;
  updatedAt: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  netProfit: number;
  netMarginPct: number;
  ebitda: number;
  freeCashFlow: number;
  cashBalance: number;
  cashRunwayMonths: number | null;
  cashRunwayLabel: string;
  healthScore: number;
  healthLabel: string;
  marketingSpend: number;
  cac: number | null;
  mer: number | null;
  conversionRatePct: number;
  productCount: number;
  lossMakingProducts: number;
  topFindings: string;
}

export interface SheetSyncPayload {
  key: string;
  action: "syncClients";
  syncedAt: string;
  advisor: { name: string; email: string };
  clients: SheetClient[];
}

export function googleSheetWebhookUrl(): string {
  return (process.env.GOOGLE_SHEET_WEBHOOK_URL || "").trim();
}

export function googleSheetKey(): string {
  return (process.env.GOOGLE_SHEET_KEY || "").trim();
}

/** Only exposes whether the sheet is configured. The URL and key stay on the server. */
export function getGoogleSheetMeta() {
  return {
    googleSheetReady: Boolean(googleSheetWebhookUrl() && googleSheetKey()),
  };
}

export type SheetSyncResult =
  | { ok: true; synced: number; added: number; updated: number; sheet: string; message: string }
  | { ok: false; error: string };

/** Sends the client records to the user's own Google Apps Script web app. */
export async function postClientsToSheet(payload: SheetSyncPayload): Promise<SheetSyncResult> {
  const url = googleSheetWebhookUrl();
  if (!url || !payload.key) {
    return { ok: false, error: "Google Sheet is not connected. Add GOOGLE_SHEET_WEBHOOK_URL and GOOGLE_SHEET_KEY in .env.local." };
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return { ok: false, error: "GOOGLE_SHEET_WEBHOOK_URL is not a valid URL." };
  }
  const isLocalTest = parsedUrl.protocol === "http:" && ["127.0.0.1", "localhost"].includes(parsedUrl.hostname);
  if (parsedUrl.protocol !== "https:" && !isLocalTest) {
    return { ok: false, error: "GOOGLE_SHEET_WEBHOOK_URL must be an https URL." };
  }
  let response: Response;
  try {
    response = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? `Could not reach Google Sheet: ${error.message}`.slice(0, 240) : "Could not reach Google Sheet.",
    };
  }
  const text = await response.text().catch(() => "");
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (response.status === 401 || response.status === 403) {
    return {
      ok: false,
      error:
        "Google blocked the request. In the Apps Script deployment, set \"Who has access\" to \"Anyone\" and check the SHEET_KEY value.",
    };
  }
  if (!response.ok || !data || data.ok !== true) {
    const reason =
      (data && typeof data.error === "string" && data.error) ||
      (text && text.startsWith("<") ? "The URL returned a web page instead of the sync script. Check the deployment URL and access setting." : "") ||
      `Google Sheet sync failed (status ${response.status}).`;
    return { ok: false, error: String(reason).slice(0, 300) };
  }
  const synced = typeof data.synced === "number" ? data.synced : payload.clients.length;
  const added = typeof data.added === "number" ? data.added : synced;
  const updated = typeof data.updated === "number" ? data.updated : Math.max(0, synced - added);
  const sheet = typeof data.sheet === "string" && data.sheet ? data.sheet.slice(0, 120) : "your Google Sheet";
  return {
    ok: true,
    synced,
    added,
    updated,
    sheet,
    message: `Synced ${synced} client${synced === 1 ? "" : "s"} to ${sheet} (${added} new, ${updated} updated).`,
  };
}
