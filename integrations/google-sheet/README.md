# Busyness → Google Sheet sync

Busyness can send your client list and latest numbers to your own Google Sheet. You control the sheet.

## What gets written

- **Clients** tab: one row per business (client). A later sync updates the same row, matched by business id.
  Columns include owner name and email, business details, access plan and expiry, revenue, gross profit, net profit,
  EBITDA, free cash flow, health score, marketing numbers, product counts, and the top findings.
- **Sync Log** tab: one new row per client for every sync, so you keep a history of records over time.

## One-time setup

1. Open your Google Sheet.
2. Go to **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with [`Code.gs`](./Code.gs) from this folder and save.
4. Go to **Project Settings → Script properties** and add:
   - `SHEET_KEY` = the same value as `GOOGLE_SHEET_KEY` in Busyness `.env.local`
   - `SPREADSHEET_ID` = your sheet id (only needed if the script is not opened from the sheet)
5. Go to **Deploy → Manage deployments**. Edit the existing deployment (or create a new web app):
   - **Execute as:** Me
   - **Who has access:** Anyone
   - **Version:** New version
   - Deploy and authorize the script when Google asks.
6. Make sure `GOOGLE_SHEET_WEBHOOK_URL` in Busyness `.env.local` is the web app URL ending in `/exec`.
7. Restart Busyness, open the Data Room, and press **Sync clients to Google Sheet**.

## Notes

- The current deployment URL returns `401` to server requests when access is not set to **Anyone**.
  The deployment must be public for Busyness to reach it. The script checks `SHEET_KEY` and does not return sheet data.
- The key you use is also part of the deployment URL. For stronger protection, replace both the
  `GOOGLE_SHEET_KEY` in `.env.local` and `SHEET_KEY` in the script with a random value (for example `openssl rand -hex 24`).
- Rows are written as values. Text that starts with `=`, `+`, `-`, or `@` is stored as plain text, so it cannot run as a formula.
- Deleting a business or your account in Busyness does not remove rows you already synced to your sheet. Delete them in the sheet if you want them gone.
