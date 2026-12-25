import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  FileSpreadsheet,
  Globe2,
  Lock,
  Mail,
  PhoneCall,
  Presentation,
  ScanEye,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import { PLANS, type MetaResponse } from "../shared/types";
import { SAMPLE_PROJECTS, SAMPLE_PROJECT_DISCLAIMER } from "../shared/projects";
import { Scene3D } from "./Scene3D";
import { Logo, Reveal, ScenarioBadge } from "./ui";

const SECTORS = [
  "Retail & E-commerce",
  "Food & Restaurant",
  "SaaS & Technology",
  "Services & Agency",
  "Manufacturing",
  "Wholesale",
  "Healthcare & Wellness",
  "Education",
  "Real Estate",
  "Freelance & Solo",
];

const FEATURES = [
  {
    icon: ScanEye,
    title: "Loss detector",
    text: "See which products lose money after overhead, marketing, depreciation, and interest. Not just before cost.",
    tone: "cyan",
  },
  {
    icon: BrainCircuit,
    title: "X-Ray Signals",
    text: "Hidden risks most analysts miss: profit concentration, CAC payback gap, price leverage, and profit-versus-cash traps.",
    tone: "violet",
  },
  {
    icon: Presentation,
    title: "Boardroom Mode",
    text: "A full-screen story with your opening line, the exact leader to speak to, what to ask them to approve, and a 14-day close.",
    tone: "pink",
  },
  {
    icon: SlidersHorizontal,
    title: "Rescue Lab",
    text: "Move price, cost, volume, and marketing sliders. See net profit, free cash flow, and health score change live.",
    tone: "emerald",
  },
  {
    icon: PhoneCall,
    title: "Outbound client desk",
    text: "Get a sharp call brief for each prospect, disclosure-ready. Place the call through a voice provider when connected.",
    tone: "amber",
  },
  {
    icon: FileSpreadsheet,
    title: "Power BI packs",
    text: "Download the whole business as clean CSV tables, ready to load into Power BI in minutes. No copy-paste.",
    tone: "blue",
  },
];

export function Landing({
  meta,
  onStart,
}: {
  meta: MetaResponse | null;
  onStart: (mode: "signup" | "signin") => void;
}) {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Logo />
        <nav className="landing-links" aria-label="Main">
          <a href="#how">How it works</a>
          <a href="#power">Analyst power</a>
          <a href="#pricing">Pricing</a>
          <a href="#projects">Projects</a>
          <a href="#security">Privacy</a>
        </nav>
        <div className="landing-nav-actions">
          <button className="btn btn-ghost" onClick={() => onStart("signin")}>
            Sign in
          </button>
          <button className="btn btn-primary" onClick={() => onStart("signup")}>
            Start my review <ArrowRight size={16} />
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-grid-bg" aria-hidden="true" />
        <div className="hero-copy">
          <motion.div
            className="eyebrow-pill"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Sparkles size={14} />
            You are the growth partner. Busyness hunts the money leaks.
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
          >
            Catch the money leak. Walk into the boardroom{" "}
            <span className="grad-text">like you already have a senior analyst team.</span>
          </motion.h1>
          <motion.p
            className="hero-sub"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16 }}
          >
            One business link. A few numbers. Minutes later you know where the money leaks, which products pay,
            the right KPIs, and exactly what to ask leadership to approve.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.24 }}
          >
            <button className="btn btn-primary btn-lg" onClick={() => onStart("signup")}>
              Analyse my first business <ArrowRight size={18} />
            </button>
            <a className="btn btn-ghost btn-lg" href="#how">
              See how it works
            </a>
          </motion.div>
          <motion.div
            className="hero-chips"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.34 }}
          >
            <span><ShieldCheck size={15} /> Encrypted, private business data</span>
            <span><Globe2 size={15} /> Built for Bangladesh and the world</span>
            <span><Zap size={15} /> Find the leak · fix the leak · keep the profit</span>
          </motion.div>
        </div>

        <div className="hero-stage">
          <Scene3D variant="hero" className="hero-scene" />
          <div className="hero-orbit-glow" aria-hidden="true" />
          <motion.div
            className="float-card float-card-1 glass"
            animate={{ y: [0, -13, 0], rotate: [-1.5, 1.2, -1.5] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="float-card-head">
              <span className="dot dot-red" /> Leak found
            </div>
            <div className="float-card-value">৳1,05,000<span>/mo</span></div>
            <div className="float-card-foot">2 products lose money after full costs</div>
            <div className="mini-spark">
              {[42, 55, 38, 64, 48, 72, 34, 58, 46, 68].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} className={i > 6 ? "spark-red" : ""} />
              ))}
            </div>
          </motion.div>

          <motion.div
            className="float-card float-card-2 glass"
            animate={{ y: [0, 12, 0], rotate: [1.5, -1.2, 1.5] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          >
            <div className="float-card-head">
              <span className="dot dot-cyan" /> Break-even
            </div>
            <div className="float-card-value">৳9.2L<span>/mo</span></div>
            <div className="float-card-foot">You are ৳1.4L below it</div>
            <div className="progress-line">
              <span style={{ width: "72%" }} />
            </div>
          </motion.div>

          <motion.div
            className="float-card float-card-3 glass"
            animate={{ y: [0, -9, 0], rotate: [1, -1.4, 1] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          >
            <div className="float-card-head">
              <span className="dot dot-green" /> Boardroom brief ready
            </div>
            <div className="float-card-foot">
              <strong>“Your hero product carries the profit. Fix the leak first.”</strong>
            </div>
            <div className="float-card-tags">
              <span>CEO</span>
              <span>CFO</span>
              <span>CMO</span>
              <span>COO</span>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="sector-strip" aria-label="Sectors">
        <div className="sector-strip-inner">
          <span className="sector-label">Built for main-street and high-growth businesses</span>
          <div className="sector-track">
            {SECTORS.map((s) => (
              <span key={s}>{s}</span>
            ))}
            {SECTORS.map((s) => (
              <span key={`${s}-2`}>{s}</span>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">From raw numbers to a boardroom answer</span>
          <h2>Three steps. One clear analyst fee.</h2>
          <p>Give Busyness the same information you would give a senior analyst. We prepare the full review, show you a private locked preview, and unlock the findings when the fee is paid.</p>
        </Reveal>
        <div className="steps-grid">
          {[
            {
              n: "01",
              icon: BarChart3,
              title: "Tell us about the business",
              text: "Website, sector, products, unit prices, unit costs, overheads, marketing, cash, loan, and tax. One guided form.",
            },
            {
              n: "02",
              icon: BrainCircuit,
              title: "Busyness does the deep work",
              text: "It builds the P&L, checks every product after full costs, corrects the KPIs, tests the marketing, and hunts hidden risks.",
            },
            {
              n: "03",
              icon: Presentation,
              title: "You lead the room",
              text: "Open Boardroom Mode. You get the exact opening, the leader-by-leader talk track, what to acquire, and a 14-day close.",
            },
          ].map((step, i) => (
            <Reveal key={step.n} delay={i * 0.1} className="step-card glass">
              <div className="step-top">
                <span className="step-n">{step.n}</span>
                <step.icon size={22} />
              </div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="power" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">Not another pretty dashboard</span>
          <h2>Analyst power that goes past the obvious.</h2>
          <p>Busyness connects product profit, financing, cash, marketing payback, and your boardroom conversation in one place.</p>
        </Reveal>
        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08} className={`feature-card glass tone-${f.tone}`}>
              <div className="feature-icon">
                <f.icon size={22} />
              </div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="formula-strip glass">
          <div className="formula-strip-title">
            <Wallet size={18} /> Real finance, not guesses
          </div>
          <div className="formula-chips">
            {[
              "Gross margin",
              "EBITDA",
              "EBIT",
              "Interest cover",
              "DSCR",
              "Free cash flow",
              "Break-even after debt",
              "CAC payback",
              "Price leverage",
              "Profit concentration",
            ].map((x) => (
              <span key={x}><CheckCircle2 size={13} /> {x}</span>
            ))}
          </div>
        </Reveal>
      </section>

      <section id="pricing" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">Private paid work</span>
          <h2>Senior analyst work is not free advice.</h2>
          <p>You are not paying for software. You are paying for a clear diagnosis, a plan, and the words to lead the room. Choose one review or an ongoing monthly partnership.</p>
        </Reveal>
        <div className="pricing-grid">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.key} delay={i * 0.08} className={`price-card glass ${plan.key === "diagnostic" ? "featured" : ""}`}>
              {plan.key === "diagnostic" && <span className="price-tag">Most chosen</span>}
              <span className="price-name">{plan.name}</span>
              <div className="price-value">{plan.priceLabel}<span>{plan.billing}</span></div>
              <p className="price-tagline">{plan.tagline}</p>
              <ul className="price-features">
                {plan.features.map((f) => (
                  <li key={f}><CheckCircle2 size={15} /> {f}</li>
                ))}
              </ul>
              <button className={`btn ${plan.key === "diagnostic" ? "btn-primary" : "btn-ghost"} btn-lg btn-block`} onClick={() => onStart("signup")}>
                {plan.key === "diagnostic" ? "Start my review" : "Talk to us monthly"} <ArrowRight size={16} />
              </button>
            </Reveal>
          ))}
        </div>
        <p className="tiny-note pricing-note">You see your own inputs and a locked preview first. The full report, Boardroom Mode, client link, email, and chat unlock after payment. Prices are in USD and shown in your local currency at checkout.</p>
      </section>

      <section id="projects" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">Proof Vault</span>
          <h2>Projects that show how you think.</h2>
          <p>Use these illustrative teardowns to open doors. Replace them with your own verified client wins as you grow.</p>
        </Reveal>
        <div className="projects-preview-grid">
          {SAMPLE_PROJECTS.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.08} className="project-preview glass">
              <div className="project-top">
                <span className="project-sector">{p.sector}</span>
                <ScenarioBadge />
              </div>
              <h3>{p.title}</h3>
              <p className="project-location">{p.location}</p>
              <div className="project-metrics">
                {p.metrics.map((m) => (
                  <div key={m.label}>
                    <strong>{m.value}</strong>
                    <span>{m.label}</span>
                  </div>
                ))}
              </div>
              <p className="project-lesson">“{p.lesson}”</p>
            </Reveal>
          ))}
        </div>
        <p className="tiny-note">{SAMPLE_PROJECT_DISCLAIMER}</p>
      </section>

      <section id="platforms" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">Aligned with the best</span>
          <h2>Analytics platforms we align with.</h2>
          <p>Busyness sits on top of the data stack your clients already trust.</p>
        </Reveal>
        <div className="feature-grid">
          {[
            { name: "Databricks", text: "Lakehouse data platform with BI reporting and conversational agents." },
            { name: "SAS", text: "Enterprise analytics software, including SAS Viya." },
            { name: "ThoughtSpot", text: "Search-driven analytics platform built on a semantic layer." },
            { name: "GoodData", text: "Business intelligence and embedded analytics platform." },
            { name: "Sigmoid", text: "Data and analytics services firm." },
          ].map((p, i) => (
            <Reveal key={p.name} delay={i * 0.08} className="feature-card glass tone-blue">
              <div className="feature-icon">
                <BrainCircuit size={22} />
              </div>
              <h3>{p.name}</h3>
              <p>{p.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="earn" className="section">
        <Reveal className="section-head">
          <span className="section-kicker">How you earn</span>
          <h2>Turn one review into recurring revenue.</h2>
          <p>Charge for the diagnosis. Keep the client on a monthly retainer. Add outbound calling and client share links.</p>
        </Reveal>
        <div className="steps-grid">
          {[
            { n: "01", title: "Charge per review", text: "One Growth Diagnostic per business. The client pays before unlocking the full report." },
            { n: "02", title: "Monthly retainer", text: "Keep the client on Boardroom Partner for fresh analysis, questions, and reporting every month." },
            { n: "03", title: "Outbound desk", text: "Use the call briefs to win new clients. Each won client is another review and retainer." },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1} className="step-card glass">
              <div className="step-top"><span className="step-n">{s.n}</span><TrendingUp size={22} /></div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="security" className="section">
        <Reveal className="security-panel glass">
          <div className="security-copy">
            <span className="section-kicker">Privacy by design</span>
            <h2>Their numbers are private. Treat them that way.</h2>
            <p>
              Business financials are sensitive. Busyness encrypts business records at rest with AES-256-GCM,
              isolates every account, protects sign-in sessions, and keeps every provider, payment, and calling key on the
              server. We do not sell data or show your report to anyone else.
            </p>
            <div className="security-points">
              <span><Lock size={16} /> AES-256-GCM encryption for stored business data</span>
              <span><ShieldCheck size={16} /> Every record scoped to the signed-in owner</span>
              <span><Mail size={16} /> Client links are read-only, private, and paid-only</span>
              <span><Globe2 size={16} /> Outbound calls disclose the automated assistant and respect opt-outs</span>
            </div>
          </div>
          <div className="security-visual" aria-hidden="true">
            <div className="shield-ring ring-a" />
            <div className="shield-ring ring-b" />
            <div className="shield-ring ring-c" />
            <div className="shield-core">
              <ShieldCheck size={46} />
            </div>
          </div>
        </Reveal>
      </section>

      <section className="final-cta">
        <div className="final-cta-glow" aria-hidden="true" />
        <Reveal className="final-cta-inner">
          <span className="eyebrow-pill"><TrendingUp size={14} /> Your next client meeting can sound like this</span>
          <h2>“I reviewed your numbers. Here is where the money is leaking — and what to approve today.”</h2>
          <p>Let Busyness do the analysis. You take the room.</p>
          <button className="btn btn-primary btn-lg" onClick={() => onStart("signup")}>
            Start my paid review <ArrowRight size={18} />
          </button>
          {meta && (
            <span className="cta-status">
              Senior analyst engine ready now
              {meta.emailReady ? " · Email connected" : ""}
            </span>
          )}
        </Reveal>
      </section>

      <footer className="landing-footer">
        <Logo />
        <p>Busyness · Senior business analyst and growth strategist for growing companies worldwide.</p>
        <span>
          Decision support, not audited accounts. © {new Date().getFullYear()} Busyness.{" "}
          <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a>
        </span>
      </footer>
    </div>
  );
}
