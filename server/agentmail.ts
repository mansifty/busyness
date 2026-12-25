import "./env";
import { AgentMailClient } from "agentmail";
import { Webhook } from "svix";
import type { EmailResult } from "../shared/types";

// AgentMail gives Busyness its own inbox: it creates the inbox, sends email
// from it, and answers replies that arrive through the signed webhook.

export function getAgentMailMeta(): { agentMailReady: boolean; agentMailInbox: string | null } {
  const key = (process.env.AGENTMAIL_API_KEY || "").trim();
  return {
    agentMailReady: Boolean(key),
    agentMailInbox: (process.env.AGENTMAIL_INBOX || "").trim() || null,
  };
}

let cachedClient: AgentMailClient | null = null;

export function getAgentMailClient(): AgentMailClient | null {
  const apiKey = (process.env.AGENTMAIL_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!cachedClient) cachedClient = new AgentMailClient({ apiKey });
  return cachedClient;
}

export interface AgentInbox {
  inboxId: string;
  email: string | null;
}

let inboxPromise: Promise<AgentInbox> | null = null;

/** Reuse AGENTMAIL_INBOX when set. Otherwise create (or re-fetch) the agent inbox. */
export async function ensureAgentInbox(): Promise<AgentInbox> {
  const client = getAgentMailClient();
  if (!client) throw new Error("AGENTMAIL_API_KEY is not set.");
  const configured = (process.env.AGENTMAIL_INBOX || "").trim();
  if (configured) return { inboxId: configured, email: null };
  if (!inboxPromise) {
    inboxPromise = client.inboxes
      .create({
        username: (process.env.AGENTMAIL_INBOX_USERNAME || "busyness").trim(),
        displayName: (process.env.AGENTMAIL_FROM_NAME || "Busyness").trim(),
        clientId: "busyness-agent-inbox-v1",
      })
      .then((inbox) => ({
        inboxId: String(inbox.inboxId),
        email: inbox.email ? String(inbox.email) : null,
      }))
      .catch((error) => {
        inboxPromise = null;
        throw error;
      });
  }
  return inboxPromise;
}

export async function sendAgentMail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailResult> {
  const client = getAgentMailClient();
  if (!client) {
    return {
      status: "not_configured",
      message: "AgentMail is not connected. Add AGENTMAIL_API_KEY.",
      to: params.to,
    };
  }
  try {
    const inbox = await ensureAgentInbox();
    const sent = await client.inboxes.messages.send(inbox.inboxId, {
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return {
      status: "sent",
      message: "Email sent through the AgentMail inbox.",
      id: sent?.messageId ? String(sent.messageId) : undefined,
      to: params.to,
    };
  } catch (error) {
    return {
      status: "failed",
      message: error instanceof Error ? `AgentMail failed: ${error.message}`.slice(0, 300) : "AgentMail failed.",
      to: params.to,
    };
  }
}

export interface InboundReply {
  inboxId: string;
  messageId: string;
  from: string;
  subject: string;
  text: string;
}

function textField(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((v) => textField(v)).filter(Boolean).join(", ");
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return textField(record.email ?? record.address ?? record.value ?? "");
  }
  return "";
}

/** Read a message.received webhook payload (snake_case or camelCase fields). */
export function parseInboundReply(event: any): InboundReply | null {
  const message = event?.message ?? event?.data?.message ?? null;
  if (!message) return null;
  const inboxId = textField(message.inboxId ?? message.inbox_id ?? event?.inboxId ?? event?.inbox_id);
  const messageId = textField(message.messageId ?? message.message_id);
  if (!inboxId || !messageId) return null;
  return {
    inboxId,
    messageId,
    from: textField(message.from),
    subject: textField(message.subject),
    text: textField(message.extractedText ?? message.extracted_text ?? message.text ?? "").trim(),
  };
}

export async function replyToInboundMessage(reply: InboundReply): Promise<boolean> {
  const client = getAgentMailClient();
  if (!client) return false;
  const first = reply.from ? reply.from.split("@")[0] : "there";
  const body = "Thanks for your reply. Your message reached the Busyness agent inbox, and the team will follow up shortly.";
  await client.inboxes.messages.reply(reply.inboxId, reply.messageId, {
    text: body,
    html: `<p>Hi ${first.replace(/[<>&]/g, "")},</p><p>${body}</p>`,
  });
  return true;
}

export interface WebhookOutcome {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Verify the Svix signature AgentMail sends, then act on message.received
 * by replying through the same inbox.
 */
export async function handleAgentMailWebhook(rawBody: string, headers: Headers): Promise<WebhookOutcome> {
  const secret = (process.env.AGENTMAIL_WEBHOOK_SECRET || "").trim();
  if (!secret) {
    return { status: 503, body: { ok: false, error: "AGENTMAIL_WEBHOOK_SECRET is not set." } };
  }
  const svixHeaders: Record<string, string> = {};
  for (const name of ["svix-id", "svix-timestamp", "svix-signature"]) {
    const value = headers.get(name);
    if (value) svixHeaders[name] = value;
  }
  try {
    // Svix 2.x verify() throws on a bad signature or stale timestamp.
    new Webhook(secret).verify(rawBody, svixHeaders);
  } catch {
    return { status: 400, body: { ok: false, error: "Invalid webhook signature." } };
  }
  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { ok: false, error: "Invalid webhook payload." } };
  }
  const eventType = String(event?.eventType || event?.event_type || "");
  if (eventType !== "message.received") {
    return { status: 200, body: { ok: true, ignored: eventType || "unknown" } };
  }
  const reply = parseInboundReply(event);
  if (!reply) return { status: 200, body: { ok: true, ignored: "no_message" } };

  // Never auto-reply to our own inbox (prevents reply loops).
  try {
    const inbox = await ensureAgentInbox();
    const selfAddresses = [inbox.email, inbox.inboxId].filter(Boolean).map((v) => String(v).toLowerCase());
    if (selfAddresses.includes(reply.from.toLowerCase())) {
      return { status: 200, body: { ok: true, ignored: "self" } };
    }
    const replied = await replyToInboundMessage(reply);
    return {
      status: 200,
      body: { ok: true, replied, inboxId: reply.inboxId, messageId: reply.messageId, from: reply.from },
    };
  } catch (error) {
    console.error("[Busyness] AgentMail reply failed:", error);
    return { status: 500, body: { ok: false, error: "Could not reply to the inbound message." } };
  }
}
