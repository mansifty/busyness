import { sha256 } from "../server/security";
import { PLANS } from "../shared/types";

export function planPremium(from: string): string {
  if (from === "kpi" || from === "rules") return "$497";
  if (from === "ai") return "$997";
  return PLANS.find((p) => p.key === from)?.priceLabel ?? "$497";
}

export function planPremiumLabel(from: string): string {
  if (from === "kpi" || from === "rules") return "$497";
  if (from === "ai") return "$997 / month";
  return PLANS.find((p) => p.key === from)?.priceLabel ?? "$497";
}
