import "./env";
import type { MetaResponse } from "../shared/types";

export interface AiConfig {
  provider: "gemini" | "openai";
  model: string;
  apiKey: string;
  baseUrl: string;
}

export function getAiConfig(): AiConfig | null {
  const geminiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (geminiKey) {
    return {
      provider: "gemini",
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      apiKey: geminiKey,
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    };
  }
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      apiKey: openAiKey,
      baseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    };
  }
  return null;
}

export function getAiMeta(): Pick<MetaResponse, "aiProvider" | "aiModel" | "aiReady" | "aiLabel"> {
  const cfg = getAiConfig();
  if (!cfg) {
    return {
      aiProvider: "rules",
      aiModel: null,
      aiReady: false,
      aiLabel: "Built-in analyst engine",
    };
  }
  return {
    aiProvider: cfg.provider,
    aiModel: cfg.model,
    aiReady: true,
    aiLabel: cfg.provider === "gemini" ? `Gemini (${cfg.model})` : `OpenAI (${cfg.model})`,
  };
}

function extractJson(text: string): unknown {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI did not return JSON.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function geminiGenerate(
  cfg: AiConfig,
  system: string,
  user: string,
  json: boolean,
): Promise<string> {
  const response = await fetch(
    `${cfg.baseUrl}/models/${encodeURIComponent(cfg.model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature: json ? 0.3 : 0.45,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
      }),
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Gemini request failed (${response.status}): ${detail.slice(0, 240)}`);
  }
  const data = (await response.json()) as any;
  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((part: any) => part?.text ?? "")
    .join("");
  if (!text) throw new Error("Gemini returned an empty answer.");
  return text;
}

async function openAiGenerate(
  cfg: AiConfig,
  system: string,
  user: string,
  json: boolean,
  history: { role: "user" | "assistant"; content: string }[] = [],
): Promise<string> {
  const messages = [
    { role: "system", content: system },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: user },
  ];
  const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: json ? 0.3 : 0.45,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`OpenAI request failed (${response.status}): ${detail.slice(0, 240)}`);
  }
  const data = (await response.json()) as any;
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("OpenAI returned an empty answer.");
  return text;
}

export async function callAiJson(system: string, user: string): Promise<unknown> {
  const cfg = getAiConfig();
  if (!cfg) throw new Error("No AI provider is configured.");
  const text =
    cfg.provider === "gemini"
      ? await geminiGenerate(cfg, system, user, true)
      : await openAiGenerate(cfg, system, user, true);
  return extractJson(text);
}

export async function callAiText(
  system: string,
  user: string,
  history: { role: "user" | "assistant"; content: string }[] = [],
): Promise<string> {
  const cfg = getAiConfig();
  if (!cfg) throw new Error("No AI provider is configured.");
  if (cfg.provider === "gemini") {
    // Gemini text mode with history
    const contents = [
      ...history.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: user }] },
    ];
    const response = await fetch(
      `${cfg.baseUrl}/models/${encodeURIComponent(cfg.model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.45 },
        }),
        signal: AbortSignal.timeout(45000),
      },
    );
    if (!response.ok) throw new Error(`Gemini request failed (${response.status}).`);
    const data = (await response.json()) as any;
    const text = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part: any) => part?.text ?? "")
      .join("");
    if (!text.trim()) throw new Error("Gemini returned an empty answer.");
    return text.trim();
  }
  return (await openAiGenerate(cfg, system, user, false, history)).trim();
}
