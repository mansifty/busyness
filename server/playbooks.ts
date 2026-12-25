import type { Sector } from "../shared/types";

export interface PlaybookChannel {
  name: string;
  why: string;
  firstAction: string;
}

export interface SectorPlaybook {
  positioning: string;
  channels: PlaybookChannel[];
  campaigns: { name: string; audience: string; message: string; metric: string }[];
  retentionAction: string;
  acquireCapability: { item: string; why: string; owner: string };
}

export const PLAYBOOKS: Record<Sector, SectorPlaybook> = {
  "Retail & E-commerce": {
    positioning: "Become the easiest place to buy the product that already earns you the best margin.",
    channels: [
      {
        name: "Conversion and offer fixes",
        why: "A small lift in conversion lowers CAC without more ad spend.",
        firstAction: "Rewrite the top product page around the main outcome, add reviews, and test one clear offer.",
      },
      {
        name: "Email and WhatsApp win-back",
        why: "Repeat orders pay back the cost of acquiring a customer.",
        firstAction: "Launch a 3-message flow: abandoned cart, post-purchase care, and a 21-day repeat offer.",
      },
      {
        name: "Meta and Google retargeting",
        why: "Warm visitors are cheaper to convert than cold traffic.",
        firstAction: "Show the hero product to visitors who did not buy, with one proof point and one offer.",
      },
      {
        name: "Creator and customer content",
        why: "Real use in short videos earns attention without a big production budget.",
        firstAction: "Send the hero product to 5 relevant local creators and 5 best customers for honest short videos.",
      },
    ],
    campaigns: [
      {
        name: "Hero product, one clear promise",
        audience: "Warm visitors and past buyers of the hero product",
        message: "Lead with the main result, show proof, and make the first purchase easy.",
        metric: "Conversion rate and cost per new customer",
      },
      {
        name: "Win the second order",
        audience: "First-time buyers from the last 30 days",
        message: "Thank them, help them use the product, and offer a reason to return.",
        metric: "Repeat purchase rate and gross profit per customer",
      },
      {
        name: "Loss-product rescue test",
        audience: "Existing buyers of the product that loses money",
        message: "Bundle it with the hero product or move it to a higher-margin version.",
        metric: "Net margin after bundle costs",
      },
    ],
    retentionAction: "Call or message the last 20 buyers, ask what almost stopped them from buying, and fix the top objection on the product page.",
    acquireCapability: {
      item: "One conversion-focused designer or copywriter (project basis)",
      why: "Most stores do not need more traffic first. They need the existing product page to convert better.",
      owner: "Marketing lead",
    },
  },
  "Food & Restaurant": {
    positioning: "Own one memorable reason to visit, then make repeat visits easy to book or order.",
    channels: [
      {
        name: "Google Business Profile and local search",
        why: "High-intent local buyers search for food near them before they choose.",
        firstAction: "Complete every profile field, add fresh photos, and ask happy customers for reviews with a direct link.",
      },
      {
        name: "WhatsApp and SMS regulars club",
        why: "A regular customer costs far less than a new walk-in.",
        firstAction: "Offer one simple weekly reason to return through a broadcast list customers choose to join.",
      },
      {
        name: "Local creators and office groups",
        why: "Trusted local voices fill quiet days better than broad ads.",
        firstAction: "Invite 5 local creators or nearby offices for a tasting on your slowest day.",
      },
      {
        name: "Order-ahead and combo offers",
        why: "Higher order value improves contribution per customer.",
        firstAction: "Create one hero combo around your most profitable dish and make it the first item on the menu.",
      },
    ],
    campaigns: [
      {
        name: "Slow-day fill",
        audience: "Local workers and residents within 15 minutes",
        message: "A clear time-limited offer for the slowest day, with easy ordering.",
        metric: "Orders in the slow window and contribution margin",
      },
      {
        name: "Regulars reward",
        audience: "Guests who visited at least twice",
        message: "A simple thank-you reward that brings them back this week.",
        metric: "Return visits and gross profit per regular",
      },
      {
        name: "Hero dish spotlight",
        audience: "New local followers",
        message: "Show the dish people line up for, with one reason it is different.",
        metric: "Saves, direction requests, and first orders",
      },
    ],
    retentionAction: "Message the last 30 guests with a simple thank-you and one reason to return this week. Track how many come back.",
    acquireCapability: {
      item: "A part-time local content creator",
      why: "Fresh, local proof fills seats at a lower cost than generic ads.",
      owner: "Owner or marketing lead",
    },
  },
  "SaaS & Technology": {
    positioning: "Win one narrow problem for one clear buyer, then prove value before asking for expansion.",
    channels: [
      {
        name: "Onboarding and activation",
        why: "More sign-ups do not help if new users never reach the first useful result.",
        firstAction: "Find the step where new users drop off and remove one step from onboarding this week.",
      },
      {
        name: "Case studies and search content",
        why: "Buyers search for solutions to specific problems before they talk to sales.",
        firstAction: "Publish one short case study with a real before-and-after number from a happy customer.",
      },
      {
        name: "LinkedIn and founder-led selling",
        why: "Direct conversations with a narrow buyer list beat broad brand ads early on.",
        firstAction: "List 30 target accounts, send a short helpful note, and offer a 10-minute teardown.",
      },
      {
        name: "Referral and expansion",
        why: "Existing happy users are cheaper to grow than new cold accounts.",
        firstAction: "Offer a simple referral benefit and ask the 10 most active users for one introduction.",
      },
    ],
    campaigns: [
      {
        name: "Problem-first teardown",
        audience: "30 named accounts that match your best customer",
        message: "Show a specific problem you can solve and offer a short walkthrough.",
        metric: "Qualified calls booked and cost per qualified trial",
      },
      {
        name: "Proof in 14 days",
        audience: "Trials that have not activated",
        message: "Guide them to one useful result and show what a good setup looks like.",
        metric: "Activation rate and trial-to-paid conversion",
      },
      {
        name: "Customer story series",
        audience: "Warm prospects who paused the deal",
        message: "One customer, one problem, one measured result.",
        metric: "Pipeline created and close rate",
      },
    ],
    retentionAction: "Interview 5 recently active users and 5 who cancelled. Fix the one obstacle that appears most often in onboarding.",
    acquireCapability: {
      item: "A part-time lifecycle or onboarding specialist",
      why: "Activation and retention often unlock more revenue than extra ads.",
      owner: "Product or growth lead",
    },
  },
  "Services & Agency": {
    positioning: "Own a sharp result for a clear type of client, with proof and a productized first step.",
    channels: [
      {
        name: "Referrals and partnerships",
        why: "Trusted introductions close faster and cost less than cold ads.",
        firstAction: "List 15 past clients and partners, then ask 5 of them for one specific introduction.",
      },
      {
        name: "Case studies and proof assets",
        why: "Senior buyers need evidence before they will talk.",
        firstAction: "Turn your best result into a one-page case study with before, after, and the process used.",
      },
      {
        name: "Targeted outbound",
        why: "A short list of well-matched companies is more efficient than broad lead ads.",
        firstAction: "Build a list of 40 target companies and send a short note with one useful idea for each.",
      },
      {
        name: "Productized audit or sprint",
        why: "A small paid first step lowers the risk of choosing you.",
        firstAction: "Package a fixed-scope audit or sprint with a clear deliverable and timeline.",
      },
    ],
    campaigns: [
      {
        name: "Paid diagnostic",
        audience: "Target companies with a visible growth problem",
        message: "A short, paid diagnostic that finds the biggest leak and shows the fix.",
        metric: "Diagnostic sales and conversion to full project",
      },
      {
        name: "Partner introductions",
        audience: "Agencies or professionals who serve the same buyer",
        message: "A clear referral offer with no overlap in services.",
        metric: "Qualified introductions and proposals sent",
      },
      {
        name: "Proof campaign",
        audience: "Past clients and warm leads",
        message: "Show the result you delivered and the exact next step to get the same outcome.",
        metric: "Booked calls and proposal win rate",
      },
    ],
    retentionAction: "Contact your 10 best past clients. Share one new idea for their business and ask what result they need next.",
    acquireCapability: {
      item: "A repeatable sales asset: case study, audit offer, and follow-up script",
      why: "The same proof closes more deals than more lead volume.",
      owner: "Founder or sales lead",
    },
  },
  Manufacturing: {
    positioning: "Win on reliability, total cost per unit, and the margins of the few lines that actually pay.",
    channels: [
      {
        name: "Existing distributor and B2B account review",
        why: "A small price or mix change in current accounts often moves profit faster than new leads.",
        firstAction: "Rank your top 10 accounts by gross profit, not revenue, and visit the top three.",
      },
      {
        name: "Capacity and cost audit",
        why: "Unpriced overhead, wastage, and small runs quietly destroy margin.",
        firstAction: "Calculate true cost per unit for your top 5 lines, including wastage, freight, and financing.",
      },
      {
        name: "Trade show and buyer follow-up",
        why: "B2B buyers need samples, proof, and consistent follow-up.",
        firstAction: "Build a 3-touch follow-up for open buyers with samples, lead time, and clear price tiers.",
      },
      {
        name: "Product catalog and search content",
        why: "Buyers research suppliers online before requesting quotes.",
        firstAction: "Publish a clear catalog page for your best-margin line with specs, certifications, and lead time.",
      },
    ],
    campaigns: [
      {
        name: "Margin-first account plan",
        audience: "Top existing B2B accounts",
        message: "A better mix and reliable supply with clear volume pricing.",
        metric: "Gross profit per account and repeat order rate",
      },
      {
        name: "Quote follow-up sprint",
        audience: "Open quotes from the last 60 days",
        message: "Remove one risk: offer a sample, a clear lead time, or a trial order.",
        metric: "Quote-to-order conversion and days to close",
      },
      {
        name: "Hero line campaign",
        audience: "Target buyers who need your best-margin product",
        message: "Prove quality, capacity, and total cost per unit.",
        metric: "Qualified enquiries and gross margin per order",
      },
    ],
    retentionAction: "Call your top 10 accounts and ask what makes it hard to order more from you. Fix one supply or payment friction.",
    acquireCapability: {
      item: "A costing and operations review for your top 5 products",
      why: "You cannot protect a margin you cannot measure per line.",
      owner: "Operations or finance lead",
    },
  },
  "Wholesale & Distribution": {
    positioning: "Be the fastest, most reliable source of the lines that make your buyers the most money.",
    channels: [
      {
        name: "Top-buyer margin review",
        why: "Revenue-heavy buyers can be loss-making after credit, returns, and delivery.",
        firstAction: "List your top 15 buyers by gross profit after returns and delivery cost.",
      },
      {
        name: "WhatsApp and phone reorder engine",
        why: "Reorder reminders are the cheapest source of repeat revenue.",
        firstAction: "Set a simple reorder reminder for every active buyer based on their normal buying cycle.",
      },
      {
        name: "Exclusive bundles",
        why: "A better mix raises order value and loyalty.",
        firstAction: "Bundle the hero line with one slower line that still has healthy margin.",
      },
      {
        name: "New stockist outreach",
        why: "A focused list of shops that already sell similar goods is easier to convert.",
        firstAction: "Visit or call 20 nearby shops with a one-page margin sheet and a starter offer.",
      },
    ],
    campaigns: [
      {
        name: "Reorder week",
        audience: "Buyers who are due to reorder",
        message: "Simple reorder reminder with a small volume benefit.",
        metric: "Reorder rate and gross profit per buyer",
      },
      {
        name: "Hero line push",
        audience: "Shops that do not stock the best-margin line",
        message: "Show the margin they make per unit and how fast it sells.",
        metric: "New stockists and first order value",
      },
      {
        name: "Slow-stock rescue",
        audience: "Buyers with high returns or unpaid balances",
        message: "Move slow stock with clear terms instead of blanket discounts.",
        metric: "Days of stock and net margin after returns",
      },
    ],
    retentionAction: "Call the 10 buyers who have not ordered in 45 days. Find the one reason and win back the best three.",
    acquireCapability: {
      item: "A buyer-level profit tracker",
      why: "Sales volume hides losses once credit, returns, and delivery are counted.",
      owner: "Finance or sales lead",
    },
  },
  "Healthcare & Wellness": {
    positioning: "Earn trust with clear outcomes, easy booking, and reliable follow-up.",
    channels: [
      {
        name: "Google Business Profile and local trust",
        why: "People choose local care based on reviews, clarity, and location.",
        firstAction: "Refresh your profile, add real reviews, and make the first appointment easy to book.",
      },
      {
        name: "Follow-up and recall system",
        why: "Returning patients and clients are the most profitable source of growth.",
        firstAction: "Create a simple reminder and follow-up flow for every first visit.",
      },
      {
        name: "Referral program",
        why: "Trusted referrals convert better than cold ads in health",
        firstAction: "Give happy clients a simple way to refer a friend and thank them when it works.",
      },
      {
        name: "Educational local content",
        why: "Useful content builds trust without making medical claims.",
        firstAction: "Publish answers to the five questions new clients ask most, with a clear booking link.",
      },
    ],
    campaigns: [
      {
        name: "First visit made easy",
        audience: "Local people searching for the problem you solve",
        message: "Clear process, real reviews, transparent pricing, easy booking.",
        metric: "Bookings and cost per first visit",
      },
      {
        name: "Care follow-up",
        audience: "Clients due for a follow-up or check-in",
        message: "A helpful reminder to continue the plan, not a hard sell.",
        metric: "Return visit rate and gross profit per client",
      },
      {
        name: "Refer a friend",
        audience: "Happy current clients",
        message: "Share the care with someone who needs the same support.",
        metric: "Referral bookings and cost per new client",
      },
    ],
    retentionAction: "Call your last 20 clients who did not return. Ask why, fix the most common issue, and keep the response respectful and private.",
    acquireCapability: {
      item: "A simple booking and follow-up system",
      why: "Fewer missed appointments and better recall raise profit without more ad spend.",
      owner: "Practice manager",
    },
  },
  "Education & Training": {
    positioning: "Promise one clear outcome, prove it with student results, and make the next step easy.",
    channels: [
      {
        name: "Referral and alumni stories",
        why: "Word of mouth from past students is the strongest proof.",
        firstAction: "Ask 5 successful students for a short story and a referral.",
      },
      {
        name: "Free diagnostic or trial class",
        why: "A useful first experience lowers the risk of enrolling.",
        firstAction: "Run one free diagnostic or trial class with a clear follow-up call within 24 hours.",
      },
      {
        name: "Local search and community groups",
        why: "Parents and learners search locally for trusted options.",
        firstAction: "Claim your local profile and post one helpful guide for parents or learners.",
      },
      {
        name: "Fast follow-up on enquiries",
        why: "Most education enquiries are lost to slow or missing follow-up.",
        firstAction: "Reply to every enquiry within one hour with two simple booking times.",
      },
    ],
    campaigns: [
      {
        name: "Outcome-first open class",
        audience: "Parents or learners who want a clear result",
        message: "Show the outcome, the method, and the proof from past students.",
        metric: "Show-up rate and enrolment conversion",
      },
      {
        name: "Win-back for past students",
        audience: "Students who finished a course last term",
        message: "Offer the logical next step, not a repeat of the same course.",
        metric: "Re-enrolment rate and revenue per student",
      },
      {
        name: "Refer a learner",
        audience: "Current happy students and parents",
        message: "A simple thank-you benefit for a successful referral.",
        metric: "Referral enrolments and acquisition cost",
      },
    ],
    retentionAction: "Call the last 15 people who asked about a course but did not enrol. Ask what stopped them and fix the top reason.",
    acquireCapability: {
      item: "A part-time enrolment follow-up person",
      why: "Fast, caring follow-up usually beats more leads in education.",
      owner: "Admissions lead",
    },
  },
  "Real Estate": {
    positioning: "Be the most trusted local expert for one property type and one type of buyer or seller.",
    channels: [
      {
        name: "Past client and referral engine",
        why: "Referrals and repeat clients are the lowest-cost source of deals.",
        firstAction: "Contact your last 30 clients with a useful market update and ask for one referral.",
      },
      {
        name: "Local search and listings content",
        why: "High-intent buyers and sellers search local areas before they call.",
        firstAction: "Publish one clear local guide with recent prices and one reasons to act now.",
      },
      {
        name: "Video tours and social proof",
        why: "Trust and property condition are easier to show than describe.",
        firstAction: "Record one short, honest walkthrough of your best listing and promote it locally.",
      },
      {
        name: "Lead follow-up speed",
        why: "Property leads go cold quickly when follow-up is slow.",
        firstAction: "Reply to every new lead within 15 minutes and book a call in the first message.",
      },
    ],
    campaigns: [
      {
        name: "Local market update",
        audience: "Owners in your target area",
        message: "A clear, honest update on prices and demand, with a free valuation offer.",
        metric: "Valuation bookings and cost per seller lead",
      },
      {
        name: "Buyer match list",
        audience: "Active buyers who missed a previous listing",
        message: "A short list of matching properties and one clear action.",
        metric: "Viewings booked and deal conversion",
      },
      {
        name: "Referral thank-you",
        audience: "Past clients and local partners",
        message: "A simple referral offer with a clear thank-you.",
        metric: "Referral leads and cost per closed deal",
      },
    ],
    retentionAction: "Call your 10 warmest past clients and 10 best local partners. Share one useful update and ask who they know who needs help.",
    acquireCapability: {
      item: "A follow-up and listing-content system",
      why: "Faster lead response and stronger local proof lift conversion before you spend more on ads.",
      owner: "Sales lead",
    },
  },
  "Freelance & Solo": {
    positioning: "Sell one clear outcome to one type of client, and productize the first step so buying is easy.",
    channels: [
      {
        name: "Referrals and past clients",
        why: "Your warm network is the fastest path to paid work.",
        firstAction: "Message 10 past clients or peers with one specific way you can help this month.",
      },
      {
        name: "Proof and portfolio",
        why: "One strong case study outperforms a long list of skills.",
        firstAction: "Turn your best project into a one-page story: problem, work, result.",
      },
      {
        name: "Targeted outreach",
        why: "A small list of well-matched clients beats spending on ads.",
        firstAction: "Send 5 personalized notes per day to ideal clients with one useful idea.",
      },
      {
        name: "Productized first step",
        why: "A fixed-scope offer lowers the risk of hiring you.",
        firstAction: "Create one fixed-price audit, sprint, or starter package with a clear timeline.",
      },
    ],
    campaigns: [
      {
        name: "One useful idea",
        audience: "15 ideal clients each week",
        message: "Share a specific idea for their business, then offer a short call if useful.",
        metric: "Replies and calls booked",
      },
      {
        name: "Starter package",
        audience: "Warm leads who are not ready for a full project",
        message: "A fixed-scope first step with a clear result and price.",
        metric: "Package sales and conversion to larger work",
      },
      {
        name: "Past-client reactivation",
        audience: "Clients from the last 12 months",
        message: "A new service or capacity update with a clear reason to talk now.",
        metric: "Repeat revenue and referral offers",
      },
    ],
    retentionAction: "Message 10 past clients and 10 peers today. Ask for one specific introduction or one small piece of work.",
    acquireCapability: {
      item: "One productized offer and one proof page",
      why: "Clear packaging makes it easier for senior buyers to say yes.",
      owner: "You",
    },
  },
  Other: {
    positioning: "Focus the business on the offer that earns the best margin, and make buying easy.",
    channels: [
      {
        name: "Offer and pricing fix",
        why: "Margin problems are usually faster to fix than traffic problems.",
        firstAction: "Review the price and full cost of your best and worst offers this week.",
      },
      {
        name: "Follow-up and repeat revenue",
        why: "Past customers are cheaper to sell to than new ones.",
        firstAction: "Contact your last 20 customers with one useful reason to buy again.",
      },
      {
        name: "Referral program",
        why: "Trusted introductions lower acquisition cost.",
        firstAction: "Give 5 happy customers an easy way to refer someone and thank them when it works.",
      },
      {
        name: "One focused test channel",
        why: "Testing one channel with a clear measure beats spreading a small budget.",
        firstAction: "Choose one channel where your buyers already spend time and run a 14-day test.",
      },
    ],
    campaigns: [
      {
        name: "Hero offer campaign",
        audience: "Warm leads and recent customers",
        message: "Lead with the best-margin offer and one clear proof point.",
        metric: "Cost per new customer and gross profit",
      },
      {
        name: "Win-back",
        audience: "Customers who have not bought recently",
        message: "A helpful reason to return, not a blanket discount.",
        metric: "Return rate and gross profit per customer",
      },
      {
        name: "Referral ask",
        audience: "Happy customers",
        message: "A simple referral benefit with a short, clear ask.",
        metric: "Referrals and acquisition cost",
      },
    ],
    retentionAction: "Call your last 10 customers. Ask what they valued and what almost stopped them from buying again.",
    acquireCapability: {
      item: "One clean dashboard and one follow-up routine",
      why: "You cannot fix what you do not measure each week.",
      owner: "Owner",
    },
  },
};
