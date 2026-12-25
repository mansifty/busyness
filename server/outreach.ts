import "./env";
import type { AnalysisReport, CallBrief, Metrics } from "../shared/types";
import { formatMultiple, formatPct } from "../shared/calc";
import { callAiJson, getAiConfig } from "./ai";

export interface ProspectSeed {
  company: string;
  contactName: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  sector: string;
  notes: string;
}

export function getOutboundMeta(): { outboundReady: boolean; outboundProvider: "bland" | null } {
  return {
    outboundReady: Boolean(process.env.BLAND_API_KEY),
    outboundProvider: process.env.BLAND_API_KEY ? "bland" : null,
  };
}

function rulesBrief(seed: ProspectSeed, advisorName: string, businessContext = ""): CallBrief {
  const first = seed.contactName || "there";
  const role = seed.role ? `, ${seed.role}` : "";
  const company = seed.company;
  const sector = seed.sector || "business";
  const opener = `Hi ${first}, this is Busyness calling on behalf of ${advisorName}. I am an AI assistant, and this call is brief. Is now a good time for a 30-second question about ${company}?`;
  const whyNow = `${company} is in ${sector}. Most ${sector.toLowerCase()} businesses have at least one offer that looks profitable on the sales report but loses money after overhead, marketing, and financing.`;
  const discoveryQuestions = [
    "When you look at your products or services today, do you know which ones make money after all overhead and marketing, not just before?",
    "Which offer brings in the most revenue, and which one actually brings in the most profit?",
    "How do you measure whether your marketing spend is paying back?",
    "What is the biggest number you wish you had in one place every week?",
    "If we found a leak in one product or campaign, who would need to approve a fix?",
  ];
  const valueHook = `${advisorName} uses Busyness to turn your current numbers into a boardroom-ready review in minutes: loss-making products, the right KPIs, cash and break-even, and a 30-day growth plan. It is not a generic dashboard. It tells you what to fix first.${businessContext ? ` Proof of method from ${advisorName}'s own client work: ${businessContext}` : ""}`;
  const objectionHandling = [
    {
      objection: "We already have an accountant.",
      response:
        "Good. Accountants tell you what happened. This shows which product, price, and campaign to change next week, and gives leadership a clear action plan. It works alongside your accountant.",
    },
    {
      objection: "We do not share financial data.",
      response:
        "Fair. You do not need to share bank access or private records. Only a few monthly numbers, and the review is encrypted and kept private. You can decide what to share on the call.",
    },
    {
      objection: "Send me an email.",
      response:
        "Happy to. I will send a short summary and a meeting link. What is the best email address, and which day usually works best for a 15-minute review?",
    },
  ];
  const close = `${advisorName} is opening a few growth review slots this week. Would Tuesday or Wednesday work for a 15-minute call? I will send a meeting link and a short list of what to bring.`;
  const voicemail = `Hi ${first}, this is Busyness calling for ${advisorName}. I have a short idea about profit leaks at ${company}. I will send a brief email with a meeting link. If it is useful, book a 15-minute review. Thank you.`;
  const complianceLine =
    "Disclose that this is an AI assistant calling on behalf of the advisor. Respect a request to stop or opt out immediately. Call only business contacts at a reasonable local time, and follow local calling and recording rules.";

  const scriptText = [
    `OPENER: ${opener}`,
    `WHY NOW: ${whyNow}`,
    `DISCOVERY QUESTIONS:`,
    ...discoveryQuestions.map((q, i) => `${i + 1}. ${q}`),
    `VALUE: ${valueHook}`,
    `OBJECTIONS:`,
    ...objectionHandling.map((o) => `- If "${o.objection}" → ${o.response}`),
    `CLOSE: ${close}`,
    `VOICEMAIL: ${voicemail}`,
    `COMPLIANCE: ${complianceLine}`,
  ].join("\n");

  return {
    opener,
    whyNow,
    discoveryQuestions,
    valueHook,
    objectionHandling,
    close,
    voicemail,
    complianceLine,
    scriptText,
  };
}

function text(v: unknown, fallback: string, max = 800): string {
  return typeof v === "string" && v.trim().length > 2 ? v.trim().slice(0, max) : fallback;
}

function buildScriptText(b: Omit<CallBrief, "scriptText">): string {
  return [
    `OPENER: ${b.opener}`,
    `WHY NOW: ${b.whyNow}`,
    `DISCOVERY QUESTIONS:`,
    ...b.discoveryQuestions.map((q, i) => `${i + 1}. ${q}`),
    `VALUE: ${b.valueHook}`,
    `OBJECTIONS:`,
    ...b.objectionHandling.map((o) => `- If "${o.objection}" → ${o.response}`),
    `CLOSE: ${b.close}`,
    `VOICEMAIL: ${b.voicemail}`,
    `COMPLIANCE: ${b.complianceLine}`,
  ].join("\n");
}

export async function generateCallBrief(seed: ProspectSeed, advisorName: string, businessContext = ""): Promise<CallBrief> {
  const fallback = rulesBrief(seed, advisorName, businessContext);
  const cfg = getAiConfig();
  if (!cfg) return fallback;

  const system = `You are Busyness Outbound, an honest, consultative AI business-development agent calling on behalf of ${advisorName}, founder of a growth firm.
Goal: book a 15-minute growth review meeting. Never pressure. Never lie. Never promise guaranteed results. Disclose that you are an AI assistant in the opener and on request.
The offer: ${advisorName} uses Busyness, an AI senior analyst that reviews a business's products, KPIs, financing, and marketing, then gives leadership a boardroom-ready 30-day growth plan.
Return JSON only with: opener, whyNow, discoveryQuestions (5 short questions), valueHook, objectionHandling (3 objects {objection, response}), close, voicemail, complianceLine. Keep the call under 3 minutes. Mention the sector and company naturally. Do not invent facts about the company.`;

  const user = `Prospect:
- Company: ${seed.company}
- Contact: ${seed.contactName || "Unknown"} (${seed.role || "business leader"})
- Sector: ${seed.sector || "Unknown"}
- Website: ${seed.website || "Not provided"}
- Notes: ${seed.notes || "None"}
- Advisor name: ${advisorName}\n- Advisor proof context (only as proof of method, never a fact about the prospect): ${businessContext || "None"}`;

  try {
    const raw = (await callAiJson(system, user)) as any;
    if (!raw || typeof raw !== "object") return fallback;
    const questions = Array.isArray(raw.discoveryQuestions)
      ? raw.discoveryQuestions.filter((q: any) => typeof q === "string" && q.trim()).slice(0, 6)
      : [];
    const objections = Array.isArray(raw.objectionHandling)
      ? raw.objectionHandling
          .filter((o: any) => o && typeof o === "object" && typeof o.objection === "string" && typeof o.response === "string")
          .map((o: any) => ({ objection: o.objection.slice(0, 200), response: o.response.slice(0, 600) }))
          .slice(0, 4)
      : [];
    if (questions.length < 3 || objections.length < 2) return fallback;
    const base = {
      opener: text(raw.opener, fallback.opener, 500),
      whyNow: text(raw.whyNow, fallback.whyNow, 500),
      discoveryQuestions: questions,
      valueHook: text(raw.valueHook, fallback.valueHook, 700),
      objectionHandling: objections,
      close: text(raw.close, fallback.close, 500),
      voicemail: text(raw.voicemail, fallback.voicemail, 500),
      complianceLine: text(raw.complianceLine, fallback.complianceLine, 500),
    };
    return { ...base, scriptText: buildScriptText(base) };
  } catch (error) {
    console.error("[Busyness] Call brief AI failed:", error instanceof Error ? error.message : error);
    return fallback;
  }
}

export function buildCallTask(brief: CallBrief, seed: ProspectSeed, advisorName: string, businessContext = ""): string {
  return `You are an AI outbound assistant calling on behalf of ${advisorName}, founder of a growth firm, to book a 15-minute growth review for ${seed.company}.

Who you are calling: ${seed.contactName || "the business owner"}${seed.role ? `, ${seed.role}` : ""}, at ${seed.company} (${seed.sector || "business"}).
Context: ${seed.notes || "No extra notes."}
Advisor proof context (use only if useful, never pretend it is about the prospect): ${businessContext || "None."}

Your goal: have a short, respectful conversation, learn about their business, and book a 15-minute growth review with ${advisorName}. Do not pressure. If they are not interested, thank them and end the call politely.

Start with this opener exactly or very close: "${brief.opener}"

Why it matters: ${brief.whyNow}

Discovery questions to use naturally:
${brief.discoveryQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}

Value to explain if they are interested: ${brief.valueHook}

Handle objections like this:
${brief.objectionHandling.map((o) => `- "${o.objection}" → ${o.response}`).join("\n")}

Close: ${brief.close}

If you reach voicemail, leave this message: "${brief.voicemail}"

Rules:
- Say you are an AI assistant in the first sentence. Never hide it.
- Never invent facts, prices, or guaranteed results.
- If they ask to stop or opt out, apologise, confirm no further calls, and end.
- If they give an email or meeting time, repeat it back clearly and confirm.
- Keep the call under 4 minutes.`;
}

export async function placeOutboundCall(
  seed: ProspectSeed,
  brief: CallBrief,
  advisorName: string,
  businessContext = "",
): Promise<{ ok: boolean; callId?: string; message: string }> {
  const apiKey = process.env.BLAND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      message: "Outbound calling is not connected. Add BLAND_API_KEY to .env.local to place real calls. The call script below is ready to use.",
    };
  }
  const task = buildCallTask(brief, seed, advisorName, businessContext);
  try {
    const response = await fetch("https://api.bland.ai/v1/calls", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone_number: seed.phone,
        task,
        first_sentence: brief.opener,
        voice: process.env.BLAND_VOICE || "maya",
        max_duration: 5,
        wait_for_greeting: true,
        record: process.env.OUTBOUND_RECORD === "true",
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await response.json().catch(() => ({}))) as any;
    if (!response.ok || data?.status === "error") {
      return {
        ok: false,
        message: String(data?.message || data?.errors || `Call provider rejected the request (${response.status}).`).slice(0, 300),
      };
    }
    if (!data?.call_id) return { ok: false, message: "Call provider did not return a call ID." };
    return { ok: true, callId: String(data.call_id), message: "Call queued." };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? `Call failed: ${error.message}`.slice(0, 300) : "Call failed.",
    };
  }
}

export async function syncOutboundCall(callId: string): Promise<{ ok: boolean; status?: string; message: string }> {
  const apiKey = process.env.BLAND_API_KEY;
  if (!apiKey) return { ok: false, message: "Outbound calling is not connected." };
  try {
    const response = await fetch(`https://api.bland.ai/v1/calls/${encodeURIComponent(callId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    const data = (await response.json().catch(() => ({}))) as any;
    if (!response.ok) return { ok: false, message: String(data?.message || "Could not load call status.").slice(0, 200) };
    return { ok: true, status: String(data?.status || "unknown"), message: "Call status updated." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? `Sync failed: ${error.message}`.slice(0, 200) : "Sync failed." };
  }
}

export function renderOutreachContextForTests(m: Metrics, r: AnalysisReport): string {
  return `${formatPct(m.netMarginPct)} ${formatMultiple(m.marketing.mer)} ${r.healthLabel}`;
}
