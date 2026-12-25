/**
 * Busyness → Google Sheet sync receiver.
 *
 * Setup:
 *   1. Open your Google Sheet → Extensions → Apps Script.
 *   2. Replace the code in Code.gs with this file and save.
 *   3. Project Settings → Script properties → Add property:
 *        SHEET_KEY = <the same value as GOOGLE_SHEET_KEY in Busyness .env.local>
 *      For a standalone script (not opened from the sheet), also add:
 *        SPREADSHEET_ID = <the id from your sheet URL>
 *   4. Deploy → Manage deployments → edit the existing deployment (or create one).
 *        Version: New version
 *        Who has access: Anyone
 *      The web app URL must stay the same as GOOGLE_SHEET_WEBHOOK_URL in .env.local.
 *   5. Press "Sync clients to Google Sheet" in the Busyness Data Room.
 *
 * Security notes:
 *   - This script only accepts requests that include the matching key.
 *   - It never returns sheet contents. It only writes the rows it receives.
 *   - Text that starts with =, +, - or @ is written as plain text so it cannot run as a formula.
 */

var CLIENTS_SHEET = "Clients";
var LOG_SHEET = "Sync Log";

var CLIENT_HEADERS = [
  "Business ID", "Business Name", "Owner Name", "Owner Email", "Sector", "Country", "Currency",
  "Website", "Description", "Access Tier", "Plan", "Paid At", "Access Ends", "Auto Renew",
  "Created At", "Updated At", "Revenue", "COGS", "Gross Profit", "Gross Margin %", "Net Profit",
  "Net Margin %", "EBITDA", "Free Cash Flow", "Cash Balance", "Cash Runway (months)",
  "Cash Runway", "Health Score", "Health Label", "Marketing Spend", "CAC", "MER",
  "Conversion Rate %", "Products", "Loss-Making Products", "Top Findings"
];

var CLIENT_KEYS = [
  "id", "businessName", "ownerName", "ownerEmail", "sector", "country", "currency",
  "website", "description", "accessTier", "planName", "paidAt", "expiresAt", "autoRenew",
  "createdAt", "updatedAt", "revenue", "cogs", "grossProfit", "grossMarginPct", "netProfit",
  "netMarginPct", "ebitda", "freeCashFlow", "cashBalance", "cashRunwayMonths",
  "cashRunwayLabel", "healthScore", "healthLabel", "marketingSpend", "cac", "mer",
  "conversionRatePct", "productCount", "lossMakingProducts", "topFindings"
];

var LOG_HEADERS = [
  "Synced At", "Business ID", "Business Name", "Owner Email", "Access Tier", "Plan",
  "Access Ends", "Revenue", "Net Profit", "Health Score", "Health Label"
];

function doGet() {
  return json_({ ok: true, service: "busyness-sheet", message: "Busyness Google Sheet receiver is running." });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || "{}";
    var body = JSON.parse(raw);
    var props = PropertiesService.getScriptProperties();
    var expected = props.getProperty("SHEET_KEY") || "";
    if (!expected) {
      return json_({ ok: false, error: "SHEET_KEY is not set in the Apps Script properties." });
    }
    if (String(body.key || "") !== expected) {
      return json_({ ok: false, error: "Invalid key." });
    }
    if (body.action === "ping") {
      return json_({ ok: true, service: "busyness-sheet", time: new Date().toISOString() });
    }
    if (body.action !== "syncClients" || !Array.isArray(body.clients)) {
      return json_({ ok: false, error: "Unknown action." });
    }

    var ss = getSpreadsheet_(props);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var clientsSheet = ensureSheet_(ss, CLIENTS_SHEET, CLIENT_HEADERS);
      var logSheet = ensureSheet_(ss, LOG_SHEET, LOG_HEADERS);
      var syncedAt = typeof body.syncedAt === "string" ? body.syncedAt : new Date().toISOString();

      var lastRow = clientsSheet.getLastRow();
      var existing = {};
      if (lastRow > 1) {
        var ids = clientsSheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var i = 0; i < ids.length; i++) {
          var id = String(ids[i][0] || "");
          if (id) existing[id] = i + 2;
        }
      }

      var added = 0;
      var updated = 0;
      var logRows = [];

      for (var c = 0; c < body.clients.length; c++) {
        var client = body.clients[c] || {};
        var row = [];
        for (var k = 0; k < CLIENT_KEYS.length; k++) {
          row.push(toCell_(client[CLIENT_KEYS[k]]));
        }
        var clientId = String(client.id || "");
        if (!clientId) continue;
        if (existing[clientId]) {
          clientsSheet.getRange(existing[clientId], 1, 1, row.length).setValues([row]);
          updated++;
        } else {
          clientsSheet.appendRow(row);
          existing[clientId] = clientsSheet.getLastRow();
          added++;
        }
        logRows.push([
          syncedAt,
          clientId,
          toCell_(client.businessName),
          toCell_(client.ownerEmail),
          toCell_(client.accessTier),
          toCell_(client.planName),
          toCell_(client.expiresAt),
          toCell_(client.revenue),
          toCell_(client.netProfit),
          toCell_(client.healthScore),
          toCell_(client.healthLabel)
        ]);
      }

      if (logRows.length > 0) {
        logSheet.getRange(logSheet.getLastRow() + 1, 1, logRows.length, LOG_HEADERS.length).setValues(logRows);
      }

      return json_({
        ok: true,
        synced: added + updated,
        added: added,
        updated: updated,
        sheet: ss.getName(),
        time: new Date().toISOString()
      });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return json_({ ok: false, error: String(error && error.message ? error.message : error).slice(0, 300) });
  }
}

function getSpreadsheet_(props) {
  var id = props.getProperty("SPREADSHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error("Set SPREADSHEET_ID in the Script properties, or run this script from the sheet.");
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#ff9f1a");
    headerRange.setFontColor("#000000");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Writes strings as plain text and blocks spreadsheet formula injection. */
function toCell_(value) {
  if (typeof value === "number") return isFinite(value) ? value : "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === null || value === undefined) return "";
  var text = String(value);
  if (text.length > 50000) text = text.slice(0, 50000);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
