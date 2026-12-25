# Busyness — Technical Audit and Transformation Plan

Date: 2026-12-25

## 1. Audit of the Existing Application

### 1.1 Architecture Overview

- **Stack**: Bun + TypeScript, React 19 SPA, SQLite (bun:sqlite), AES-256-GCM encryption.
- **Frontend**: React 19, Framer Motion, Three.js, Recharts, Lucide icons. Built with Bun build script.
- **Backend**: Bun.serve HTTP server, single-file router in `server/index.ts` (~1,650 lines).
- **Database**: SQLite with encrypted business data (data_enc, snapshot_enc, analysis_enc).
- **AI**: Optional Gemini/OpenAI via `server/ai.ts`. Falls back to rules engine (`buildRulesReport`).
- **Market research**: Static benchmark data (Damodaran, CMO Survey, Census) + competitor URL scanning.
- **Financial engine**: Deterministic `computeMetrics` in `shared/calc.ts` (income statement, cash flow, ratios, product P&L).
- **Auth**: Session cookies, password hashing, rate limiting.
- **Payments**: Stripe checkout + webhook, bank transfer + OTP access codes.
- **Admin**: Email-gated admin panel (Mahir Ahmed only) with client list, grant/revoke membership.

### 1.2 Files and Responsibilities

| File | Lines | Role |
|------|-------|------|
| `server/index.ts` | ~1,650 | HTTP router, all API endpoints, auth, business CRUD, admin, outreach, Stripe webhook |
| `server/analyst.ts` | ~1,325 | Rules report builder, deep signals, stakeholder alignment, executive brief |
| `server/market.ts` | ~444 | Sector benchmarks, competitor scanning, market research |
| `server/calc.ts` (shared) | ~400 | Financial metrics computation |
| `server/ai.ts` | ~130 | AI provider config, Gemini/OpenAI calls |
| `server/website.ts` | ~170 | Website scanning with SSRF protection |
| `server/db.ts` | ~400 | SQLite schema and queries |
| `server/security.ts` | ~200 | Encryption, sessions, rate limiting |
| `server/validate.ts` | ~100 | Input validation |
| `server/email.ts` | ~150 | Resend email sending |
| `server/billing.ts` | ~300 | Stripe integration |
| `server/outreach.ts` | ~250 | Bland AI outbound calls |
| `server/export.ts` | ~200 | Power BI ZIP export |
| `src/Wizard.tsx` | ~600 | 6-step business input form |
| `src/Dashboard.tsx` | ~400 | Main workspace with tabs |
| `src/Tabs.tsx` | ~1,200 | Tab content (overview, report, marketing, lab, data) |
| `src/AdminPanel.tsx` | ~250 | Admin client management |
| `src/api.ts` | ~150 | Frontend API client |
| `shared/types.ts` | ~450 | TypeScript types |
| `shared/calc.ts` | ~400 | Financial calculations (shared) |

### 1.3 Biggest Architectural Weaknesses

#### W1: No real-time web research
- **Current**: Market research uses static benchmark data (Damodaran, CMO Survey, Census) with fixed values. Competitor URLs are scanned for title/description/headings only.
- **Problem**: The user expects the AI to actually search the web for industry trends, competitor pricing, market size, and regulations. Static benchmarks are not "research."
- **Impact**: Market claims are not verifiable or current.

#### W2: No progressive AI stakeholder discovery
- **Current**: The Wizard is a 6-step form. The user fills in all fields at once. The AI does not ask follow-up questions or adapt.
- **Problem**: A professional business analyst conducts interviews, asks adaptive questions, and discovers hidden problems. The form-based approach cannot do this.
- **Impact**: The AI never truly "understands" the business before analyzing.

#### W3: No evidence traceability
- **Current**: Findings are text strings. There is no link from a finding to the source data row or calculation that produced it.
- **Problem**: Users cannot click a KPI and see how it was calculated. Users cannot inspect the transaction behind an anomaly.
- **Impact**: Trust in the analysis is low. Users cannot verify claims.

#### W4: AI chat does not disclose limitations
- **Current**: `askAnalyst` answers questions using the report data. It does not tell the user what data is missing or what it could not determine.
- **Problem**: The AI should say "I cannot answer this because X data is missing" instead of guessing.
- **Impact**: Users may trust unsupported answers.

#### W5: Monolithic server file
- **Current**: `server/index.ts` is ~1,650 lines handling all routing, auth, business CRUD, admin, outreach, Stripe, and more.
- **Problem**: Hard to maintain, test, and extend. No separation of concerns.
- **Impact**: Adding new features (research, discovery, analytics) is risky.

#### W6: No multi-agent architecture
- **Current**: All analysis is in one `analyst.ts` file. There is no separation between discovery, financial, market, strategy, and validation.
- **Problem**: The directive requires specialized agents. The current code mixes all concerns.
- **Impact**: Cannot independently improve or test individual analytical capabilities.

#### W7: No automated tests beyond calc
- **Current**: Only `tests/calc.test.ts` exists (20 tests for financial calculations).
- **Problem**: No tests for API endpoints, auth, data isolation, market research, or end-to-end flows.
- **Impact**: Cannot verify security or regression.

#### W8: No data analytics pipeline
- **Current**: Excel data is parsed in the browser. No statistical analysis (trend, correlation, segmentation, outlier detection) is performed.
- **Problem**: The app computes financial metrics but does not do real data analytics.
- **Impact**: Cannot discover patterns in multi-period or multi-dimensional data.

#### W9: Admin panel embedded in user dashboard
- **Current**: The admin panel is a tab inside the main Dashboard component, shown only when `isAdmin` is true.
- **Problem**: The user wants a separate admin dashboard showing business growth, approval needs, and platform metrics.
- **Impact**: Admin experience is mixed with user experience.

#### W10: No favicon change
- **Current**: `index.html` references `/logo.svg` (green/brown tree theme) as favicon. The actual orange neon favicon is at `/favicon.svg`.
- **Problem**: Browser tab shows the wrong logo.
- **Impact**: Brand inconsistency.

### 1.4 What Already Works Well

1. **Financial calculations** are deterministic and well-tested (calc.ts + calc.test.ts).
2. **Security** is strong: AES-256-GCM encryption, owner-scoped records, rate limiting, CSRF protection, SSRF protection, formula injection guard.
3. **Auth** is solid: session cookies, password hashing, password reset with atomic consumption.
4. **Payment flow** is complete: Stripe checkout, webhook verification, bank transfer + OTP, admin grant/revoke.
5. **Admin panel** exists and works via API (tested end-to-end).
6. **Website scanning** is robust with SSRF protection and redirect following.
7. **Competitor scanning** scans public pages and extracts title/description/headings.
8. **Market benchmarks** are sourced from real publications (Damodaran, CMO Survey, Census).
9. **Data quality warnings** are non-blocking and flag inconsistent inputs.
10. **Google Sheet sync** is implemented (server-side POST to Apps Script).

## 2. Implementation Plan

### Phase 1: Immediate Fixes (1-2 days)
- [x] Fix favicon: change `/logo.svg` to `/favicon.svg` in index.html
- [ ] Admin panel visibility: ensure it works on the public tunnel (session cookie issue)
- [ ] Create separate admin dashboard route with growth metrics
- [ ] AI chat discloses missing data and limitations

### Phase 2: AI Research Capability (3-5 days)
- [ ] Add web search to market research (use search API or scraping)
- [ ] Make competitor scanning extract pricing, features, positioning
- [ ] Add source citations with dates for all market claims
- [ ] Add "researched at" timestamp and "could not find" disclosures

### Phase 3: Progressive Stakeholder Discovery (5-7 days)
- [ ] Convert Wizard into adaptive conversation (AI asks one question at a time)
- [ ] AI remembers previous answers and adapts
- [ ] Create structured Business Requirements Document
- [ ] Maintain requirements traceability matrix

### Phase 4: Evidence Traceability (3-5 days)
- [ ] Link every finding to source data (product ID, metric name, formula)
- [ ] Add "how was this calculated" drill-down for every KPI
- [ ] Add "inspect source records" for financial anomalies
- [ ] Add evidence chain for recommendations

### Phase 5: Multi-Agent Architecture (5-7 days)
- [ ] Split analyst.ts into specialized modules
- [ ] Create orchestrator that routes questions to the right agent
- [ ] Add validation agent that checks calculations and assumptions
- [ ] Add quality gate before publishing findings

### Phase 6: Data Analytics Pipeline (5-7 days)
- [ ] Implement statistical analysis (trend, correlation, segmentation)
- [ ] Add outlier detection and anomaly reporting
- [ ] Add cohort analysis for customer data
- [ ] Add forecasting with confidence intervals

### Phase 7: Security and QA (3-5 days)
- [ ] Cross-account isolation tests
- [ ] Financial calculation regression tests with known datasets
- [ ] End-to-end test: registration → discovery → upload → analysis → report
- [ ] Penetration testing within authorized scope

### Phase 8: Production Readiness (2-3 days)
- [ ] Monitoring and logging
- [ ] Backup automation
- [ ] Performance optimization
- [ ] Documentation

## 3. Priority Order

1. **P0 (Critical)**: Fix favicon, admin panel visibility, AI chat limitations disclosure
2. **P1 (High)**: Admin dashboard with growth metrics, real web research
3. **P2 (Medium)**: Progressive stakeholder discovery, evidence traceability
4. **P3 (Low)**: Multi-agent architecture, data analytics pipeline, automated tests

## 4. Architectural Recommendations

1. **Split `server/index.ts`** into route modules: `routes/auth.ts`, `routes/businesses.ts`, `routes/admin.ts`, `routes/outreach.ts`, `routes/billing.ts`.
2. **Split `server/analyst.ts`** into: `agents/discovery.ts`, `agents/financial.ts`, `agents/market.ts`, `agents/strategy.ts`, `agents/validation.ts`, `agents/reporting.ts`.
3. **Add a research service** that can search the web (using a search API like Google Custom Search or Brave Search) and extract structured information.
4. **Add a conversation engine** that maintains state across multiple turns and asks adaptive questions.
5. **Add an evidence store** that links every finding to its source data and calculation.
6. **Add a test suite** with known datasets and expected results for every financial formula.

## 5. What Cannot Be Done in One Session

The full transformation described in the directive is a multi-week project. In this session, I will:

1. Fix the favicon (done).
2. Create the audit and plan (this document).
3. Implement the admin dashboard with growth metrics.
4. Improve AI chat to disclose limitations.
5. Improve market research to extract more from competitor pages.
6. Start the progressive discovery conversation engine.

The remaining phases will require additional sessions.
