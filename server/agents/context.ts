import type { BusinessInput, Metrics, DeepSignal } from "../../shared/types";

/**
 * Context Agent
 *
 * Adds sector- and country-aware intelligence to the report:
 * seasonal patterns, local market notes, and production guidance.
 */
export function buildContextInsights(input: BusinessInput, m: Metrics): DeepSignal[] {
  const signals: DeepSignal[] = [];
  const country = input.country || "your market";
  const sector = input.sector;

  if (sector === "Food & Restaurant") {
    signals.push({
      title: "Seasonal demand pattern",
      headline: "Match production to the season, not to last month",
      detail: `In ${country}, food demand shifts with the weather. Cold items (ice cream, cold drinks, salads) peak in summer; warm items (soups, hot drinks, heavy meals) peak in winter. Plan production and inventory 4 to 6 weeks ahead of each season, and reduce or pause low-margin seasonal items out of season. Do not carry summer stock into winter.`,
      severity: "warning",
    });
    signals.push({
      title: "Country-specific menu and pricing",
      headline: `Adapt the offer to ${country}`,
      detail: `Taste, portion size, spice level, and price tolerance differ by country and even by city. Test the menu locally, source ingredients locally to cut cost and lead time, and set prices against local competitors, not against your home market.`,
      severity: "opportunity",
    });
    const lossProducts = m.products.filter((p) => p.netProfit < -0.005);
    if (lossProducts.length > 0) {
      signals.push({
        title: "Hide loss-making seasonal items",
        headline: `${lossProducts.length} product${lossProducts.length > 1 ? "s" : ""} should be paused or repriced`,
        detail: `Loss-making items drag down profit in every season. Pause them out of season, reprice them in season, or replace them with higher-margin seasonal alternatives. Do not keep a loser on the menu just because it sells.`,
        severity: "warning",
      });
    }
  } else if (sector === "Retail & E-commerce") {
    signals.push({
      title: "Country-specific demand and shipping",
      headline: `Adapt assortment and delivery to ${country}`,
      detail: `Buying habits, payment methods, and delivery expectations differ by country. Localise the product mix, offer local payment options, and set shipping promises you can keep. Seasonal peaks (holidays, festivals) should drive inventory 6 to 8 weeks ahead.`,
      severity: "opportunity",
    });
  } else if (sector === "Manufacturing" || sector === "Wholesale & Distribution") {
    signals.push({
      title: "Seasonal production planning",
      headline: "Smooth production across the year",
      detail: `In ${country}, demand has seasonal peaks. Build inventory ahead of peak season and avoid over-production in slow months to protect cash. Track raw-material prices by season and buy ahead when prices are low.`,
      severity: "opportunity",
    });
  } else {
    signals.push({
      title: "Local market context",
      headline: `Adapt to ${country}`,
      detail: `Costs, prices, and demand patterns in ${country} may differ from your assumptions. Validate pricing, payment, and delivery against local competitors before scaling.`,
      severity: "opportunity",
    });
  }

  return signals;
}
