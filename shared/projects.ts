export interface SampleProject {
  id: string;
  title: string;
  sector: string;
  location: string;
  situation: string;
  found: string;
  move: string;
  outcome: string;
  metrics: { label: string; value: string }[];
  lesson: string;
}

// These are illustrative teardowns, not verified client results.
// Replace them with your own real case studies before you present them as proof.
export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: "dhaka-fashion",
    title: "The fashion label that grew revenue and lost money",
    sector: "Retail & E-commerce",
    location: "Dhaka, Bangladesh",
    situation:
      "A clothing label had six active products, steady social traffic, and a founder who was sure the problem was not enough advertising.",
    found:
      "Two products made a positive margin before overhead, so they looked healthy on the sales report. Once payroll, ads, and packaging were allocated by revenue share, those two products were losing about ৳92,000 a month. The best seller carried almost all the profit.",
    move:
      "The team repriced one product, bundled the second with the best seller, and paused paid ads on the loss-making styles for 30 days.",
    outcome:
      "The illustrative model moved the business from a monthly loss to a small profit without adding ad budget.",
    metrics: [
      { label: "Monthly leak found", value: "৳92K" },
      { label: "Products repriced", value: "2 of 6" },
      { label: "Extra ad budget", value: "৳0" },
    ],
    lesson: "Revenue tells you what is popular. Fully loaded product profit tells you what is actually paying the bills.",
  },
  {
    id: "chattogram-restaurant",
    title: "The restaurant with full tables and an empty bank account",
    sector: "Food & Restaurant",
    location: "Chattogram, Bangladesh",
    situation:
      "A 42-seat restaurant was busy on weekends, but cash was tight and the owner could not explain why.",
    found:
      "After delivery commissions, waste, and card fees were counted, the delivery orders were close to break-even while the dine-in hero combo made most of the profit. Marketing was being spent on a discount that attracted the weakest-margin customers.",
    move:
      "The restaurant made the hero combo the first menu item, built a WhatsApp regulars list, and moved the discount budget into a slow-day local campaign.",
    outcome:
      "The illustrative plan raised contribution per order and reduced reliance on discounted delivery orders.",
    metrics: [
      { label: "Channel leak found", value: "31%" },
      { label: "Budget shifted", value: "40%" },
      { label: "New fixed cost", value: "৳0" },
    ],
    lesson: "A busy room is not proof of profit. Count every fee, every wasted plate, and every discount per order.",
  },
  {
    id: "global-saas",
    title: "The SaaS team buying sign-ups that never stayed",
    sector: "SaaS & Technology",
    location: "Remote / Global",
    situation:
      "A small B2B software team was hitting its lead target every month but missing its profit target.",
    found:
      "A new customer cost more than the first-order gross profit. With no repeat-rate data, nobody could prove the ads would ever pay back. The largest product was profitable, but onboarding drop-off hid the real bottleneck.",
    move:
      "The team cut cold ad spend, fixed one onboarding step, and started a 14-day activation campaign for stalled trials.",
    outcome:
      "The illustrative model cut acquisition waste and showed which metric leadership should review every week: cash payback, not lead count.",
    metrics: [
      { label: "CAC gap exposed", value: "1.8x" },
      { label: "Onboarding steps cut", value: "1" },
      { label: "Cold spend reduced", value: "50%" },
    ],
    lesson: "More sign-ups can grow a loss. Measure the cost to win a customer against the cash they bring back.",
  },
];

export const SAMPLE_PROJECT_DISCLAIMER =
  "Illustrative projects based on common small-business patterns. They are not verified client results. Replace them with your own verified case studies before presenting them as proof.";
