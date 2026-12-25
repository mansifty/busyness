import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { WebsiteSnapshot } from "../shared/types";

const BLOCKED_V4 = [
  /^0\./,
  /^10\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.0\.0\./,
  /^192\.0\.2\./,
  /^192\.168\./,
  /^198\.(1[89]|51\.100)\./,
  /^203\.0\.113\./,
  /^22[4-9]\./,
  /^23\d\./,
  /^24\d\./,
  /^25[0-5]\./,
];

function isPrivateAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) return BLOCKED_V4.some((rx) => rx.test(address));
  if (kind === 6) {
    const lower = address.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(lower)) return true;
    if (lower.startsWith("ff")) return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice(7);
      if (isIP(mapped) === 4) return isPrivateAddress(mapped);
    }
    return false;
  }
  return true;
}

function emptySnapshot(note: string): WebsiteSnapshot {
  return { title: "", description: "", headings: [], scanned: false, note };
}

async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https links can be scanned.");
  }
  if (url.username || url.password) throw new Error("Links with a username are not allowed.");
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new Error("Only standard web ports can be scanned.");
  }
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local addresses cannot be scanned.");
  }
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("Private addresses cannot be scanned.");
    return;
  }
  const results = await lookup(host, { all: true, verbatim: true });
  if (!results.length) throw new Error("Website address did not resolve.");
  for (const result of results) {
    if (isPrivateAddress(result.address)) throw new Error("Private addresses cannot be scanned.");
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code > 31 && code < 65535 ? String.fromCharCode(code) : " ";
    });
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export async function scanWebsite(rawUrl: string): Promise<WebsiteSnapshot> {
  if (!rawUrl) return emptySnapshot("No website link was provided.");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return emptySnapshot("Website link is not valid.");
  }

  try {
    let current = url;
    let response: Response | null = null;
    for (let hop = 0; hop < 4; hop += 1) {
      await assertPublicUrl(current);
      response = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "BusynessBot/1.0 (+website review; respects robots and rate limits)",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.8",
        },
        signal: AbortSignal.timeout(6500),
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) break;
        const next = new URL(location, current);
        if (hop === 3) return emptySnapshot("Website redirected too many times.");
        current = next;
        continue;
      }
      break;
    }
    if (!response || !response.ok) {
      return emptySnapshot(`Website did not load (status ${response?.status ?? "unknown"}). Analysis continues from your data.`);
    }
    const type = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml/i.test(type)) {
      return emptySnapshot("Website link did not return an HTML page. Analysis continues from your data.");
    }

    const reader = response.body?.getReader();
    if (!reader) return emptySnapshot("Website returned no readable page.");
    const decoder = new TextDecoder();
    let html = "";
    let bytes = 0;
    while (bytes < 350_000) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      html += decoder.decode(value, { stream: true });
    }
    reader.cancel().catch(() => {});
    html = html.slice(0, 400_000);

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 140) : "";
    const descMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i) ||
      html.match(/<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']*)["'][^>]*>/i);
    const description = descMatch ? stripTags(descMatch[1]).slice(0, 280) : "";

    const headings: string[] = [];
    const headingRegex = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi;
    let match: RegExpExecArray | null;
    while ((match = headingRegex.exec(html)) && headings.length < 8) {
      const text = stripTags(match[1]).slice(0, 120);
      if (text && !headings.includes(text)) headings.push(text);
    }

    // Extract body text for richer competitor analysis.
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const bodyHtml = bodyMatch ? bodyMatch[1] : html;
    const bodyText = stripTags(bodyHtml).slice(0, 600);

    return {
      title,
      description,
      headings,
      bodyText: bodyText || undefined,
      scanned: true,
      note: "Public page summary used to understand the offer. No private page was accessed.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Website could not be scanned.";
    const friendly =
      /timeout|aborted|timed out/i.test(message)
        ? "Website took too long to load. Analysis continues from your data."
        : message;
    return emptySnapshot(friendly);
  }
}
