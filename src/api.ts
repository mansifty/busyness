import type {
  AnalysisReport,
  AdminClient,
  AdminInsights,
  AuthResponse,
  BusinessAccess,
  BusinessDetail,
  BusinessDetailResponse,
  BusinessInput,
  BusinessSummary,
  CallBrief,
  ChatMessage,
  EmailResult,
  MetaResponse,
  OutreachPayload,
  Prospect,
  ProspectStatus,
  SharedReport,
  User,
} from "../shared/types";

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Cannot reach the server. Check that Busyness is running.");
  }
  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status}).`);
  }
  return data as T;
}

export const api = {
  meta: () => request<MetaResponse>("/api/meta"),
  me: () => request<AuthResponse>("/api/auth/me"),
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>("/api/auth/register", "POST", { name, email, password }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", "POST", { email, password }),
  logout: () => request<{ ok: boolean }>("/api/auth/logout", "POST", {}),
  forgotPassword: (email: string) => request<{ ok: boolean }>("/api/auth/forgot-password", "POST", { email }),
  resetPassword: (email: string, code: string, password: string) =>
    request<{ ok: boolean }>("/api/auth/reset-password", "POST", { email, code, password }),
  deleteAccount: (password: string) => request<{ ok: boolean }>("/api/account/delete", "POST", { password }),
  adminMe: () => request<{ isAdmin: boolean }>("/api/admin/me"),
  adminEmail: () => request<{ email: string }>("/api/admin/email"),
  adminClients: () => request<{ clients: AdminClient[] }>("/api/admin/clients"),
  adminInsights: () => request<{ insights: AdminInsights }>("/api/admin/insights"),
  adminSendExpiryAlerts: () => request<{ results: { business: string; email: string; status: string }[]; sent: number }>("/api/admin/send-expiry-alerts", "POST"),
  adminGrantMembership: (businessId: string, plan: "diagnostic" | "retainer", durationDays: number) =>
    request<{ ok: boolean; businessId: string; plan: string; durationDays: number; access: BusinessAccess }>(
      "/api/admin/grant-membership",
      "POST",
      { businessId, plan, durationDays },
    ),
  adminRevokeAccess: (businessId: string) =>
    request<{ ok: boolean; businessId: string; access: BusinessAccess }>(
      "/api/admin/revoke-access",
      "POST",
      { businessId },
    ),
  adminClientNotes: (businessId: string) =>
    request<{ notes: { id: string; businessId: string; note: string; createdBy: string; createdAt: string }[] }>(
      `/api/admin/clients/${businessId}/notes`,
    ),
  adminAddClientNote: (businessId: string, note: string) =>
    request<{ ok: boolean; id: string }>(`/api/admin/clients/${businessId}/notes`, "POST", { note }),
  adminDeleteClientNote: (noteId: string, businessId: string) =>
    request<{ ok: boolean }>(`/api/admin/clients/${businessId}/notes/${noteId}`, "DELETE"),
  adminSendReport: (businessId: string) =>
    request<{ emailStatus: EmailResult; shareUrl: string }>("/api/admin/send-report", "POST", { businessId }),

  businesses: () => request<{ businesses: BusinessSummary[] }>("/api/businesses"),
  business: (id: string) => request<BusinessDetailResponse>(`/api/businesses/${id}`),
  createBusiness: (input: BusinessInput) => request<BusinessDetailResponse>("/api/businesses", "POST", input),
  updateBusiness: (id: string, input: BusinessInput) =>
    request<BusinessDetailResponse>(`/api/businesses/${id}`, "PUT", input),
  deleteBusiness: (id: string) => request<{ ok: boolean }>(`/api/businesses/${id}`, "DELETE"),
  revokeShareLink: (id: string) =>
    request<{ ok: boolean; shareUrl: null }>(`/api/businesses/${id}/share-link/revoke`, "POST", {}),
  regenerateShareLink: (id: string) =>
    request<{ ok: boolean; shareUrl: string }>(`/api/businesses/${id}/share-link/regenerate`, "POST", {}),
  syncGoogleSheet: () =>
    request<{ ok: boolean; synced: number; added: number; updated: number; sheet: string; message: string }>(
      "/api/integrations/google-sheet/sync",
      "POST",
      {},
    ),
  analyze: (id: string) => request<BusinessDetail>(`/api/businesses/${id}/analyze`, "POST", {}),
  checkout: (id: string, plan: "diagnostic" | "retainer") =>
    request<{ url?: string; configured?: boolean; alreadyPaid?: boolean; access?: BusinessAccess }>(
      `/api/businesses/${id}/checkout`,
      "POST",
      { plan },
    ),
  verifyAccessOtp: (email: string, code: string) =>
    request<{ ok: boolean; businessId: string; plan: string; expiresAt: string }>("/api/access/verify-otp", "POST", { email, code }),
  setAutoRenew: (id: string, enabled: boolean) =>
    request<{ ok: boolean; access: BusinessAccess }>(`/api/businesses/${id}/auto-renew`, "POST", { enabled }),
  sendReport: (id: string) =>
    request<{ emailStatus: EmailResult; shareUrl: string; emailReady: boolean }>(`/api/businesses/${id}/send-report`, "POST", {}),

  chatHistory: (id: string) => request<{ messages: ChatMessage[] }>(`/api/businesses/${id}/chat`),
  chat: (id: string, question: string) =>
    request<{ answer: ChatMessage; question: ChatMessage; source: "ai" | "rules" }>(`/api/businesses/${id}/chat`, "POST", {
      question,
    }),

  publicReport: (token: string) => request<SharedReport>(`/api/public/report/${encodeURIComponent(token)}`),

  outreach: () => request<OutreachPayload>("/api/outreach/prospects"),
  addProspect: (payload: {
    company: string;
    contactName: string;
    role: string;
    phone: string;
    email: string;
    website: string;
    sector: string;
    notes: string;
  }) => request<{ prospect: Prospect; outboundReady: boolean }>("/api/outreach/prospects", "POST", payload),
  updateProspect: (id: string, payload: { status?: ProspectStatus; notes?: string }) =>
    request<{ prospect: Prospect }>(`/api/outreach/prospects/${id}`, "PATCH", payload),
  deleteProspect: (id: string) => request<{ ok: boolean }>(`/api/outreach/prospects/${id}`, "DELETE"),
  regenScript: (id: string) =>
    request<{ prospect: Prospect }>(`/api/outreach/prospects/${id}/script`, "POST", {}),
  callProspect: (id: string, confirmed: boolean) =>
    request<{ prospect: Prospect; message: string }>(`/api/outreach/prospects/${id}/call`, "POST", { confirmed }),
  syncCall: (id: string) =>
    request<{ prospect: Prospect; message: string }>(`/api/outreach/prospects/${id}/sync`, "POST", {}),
};

export function downloadExport(businessId: string): void {
  const a = document.createElement("a");
  a.href = `/api/businesses/${businessId}/export`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export type { CallBrief, AnalysisReport };
