import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { MetaResponse } from "../shared/types";
import { Logo } from "./ui";

const UPDATED = "December 25, 2026";

function BackHome() {
  return (
    <a className="btn btn-ghost btn-sm" href="/">
      <ArrowLeft size={15} /> Back to Busyness
    </a>
  );
}

function PrivacyBody() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="legal-updated">Last updated: {UPDATED}</p>
      <p>
        Busyness is a business analysis and growth planning app. This policy explains what data we collect, why we
        collect it, and what you can do about it. It applies to every account and every business record in Busyness.
      </p>

      <h2>1. Data we collect</h2>
      <ul>
        <li><strong>Account data:</strong> your name, email address, and a one-way hash of your password.</li>
        <li>
          <strong>Business data you enter:</strong> business name, sector, country, currency, website, description,
          contact email, meeting link, stakeholder details, products, prices, costs, overheads, marketing numbers,
          cash, loans, working capital, goals, and any text you add in the wizard or chat.
        </li>
        <li><strong>Public website snapshot:</strong> title, description, and headings from the website link you provide.</li>
        <li><strong>Reports and messages:</strong> the generated analysis, chat questions and answers, and Outbound Desk prospect records.</li>
        <li><strong>Payment data:</strong> plan, payment reference, access dates, and Stripe identifiers. Card numbers are handled by Stripe and are never stored by Busyness.</li>
        <li><strong>Session cookie:</strong> one cookie (<code>bb_session</code>) keeps you signed in. It is required for the app to work.</li>
        <li><strong>Security records:</strong> hashed one-time codes, expiry times, and an audit log of admin and payment events.</li>
      </ul>

      <h2>2. How we use data</h2>
      <ul>
        <li>To create your account, sign you in, reset your password, and confirm paid access.</li>
        <li>To calculate your analysis report, dashboard, product verdicts, and plans.</li>
        <li>To email you access codes, password reset codes, and the report you ask us to send.</li>
        <li>To place an outbound call only when you confirm a single call and a lawful business contact.</li>
        <li>To sync your client records to your own Google Sheet only when you press the sync button.</li>
        <li>To keep the service secure and to record admin and payment events in an audit log.</li>
      </ul>
      <p>We do not sell your data. We do not use your business data for advertising.</p>

      <h2>3. Service providers</h2>
      <p>Busyness uses these providers only as needed to run the service:</p>
      <ul>
        <li><strong>Hosting provider:</strong> runs the Busyness server and stores its database.</li>
        <li><strong>Resend:</strong> sends access codes, password reset codes, and report emails when email is connected.</li>
        <li><strong>Stripe:</strong> processes card payments and subscription billing when card checkout is enabled.</li>
        <li>
          <strong>AI provider (Google Gemini or an OpenAI-compatible provider):</strong> when an AI key is configured,
          business inputs, metrics, and report text may be sent to write strategy text and answer chat questions. The
          system is instructed to treat your text as data, not as commands.
        </li>
        <li><strong>Bland AI:</strong> places outbound calls when calling is connected and you confirm a call.</li>
        <li><strong>Google Sheets:</strong> stores a copy of the client records you choose to sync. You own and control that sheet.</li>
      </ul>

      <h2>4. How data is protected</h2>
      <ul>
        <li>Business inputs, reports, chat messages, website snapshots, and prospect notes are encrypted at rest with AES-256-GCM.</li>
        <li>Every record is scoped to the signed-in owner. Another account cannot read or change it.</li>
        <li>Passwords are hashed with Argon2id. One-time codes are keyed hashes, not plain text.</li>
        <li>API keys and payment secrets stay on the server and never reach your browser.</li>
        <li>Client share links are read-only, need a paid plan, and can be revoked from the Data Room at any time.</li>
      </ul>

      <h2>5. Retention and deletion</h2>
      <ul>
        <li>You can delete a single business in the Data Room. This removes its report, chat history, email logs, and client link.</li>
        <li>
          You can delete your account in the Data Room. This removes your account, every business, report, chat message,
          prospect record, client link, and related audit entries. Active Stripe subscriptions are cancelled first.
        </li>
        <li>Expired sessions and one-time codes are cleaned up automatically.</li>
        <li>Your own Google Sheet is controlled by you. Deleting data in Busyness does not delete rows you already synced to your sheet.</li>
      </ul>

      <h2>6. Your choices and rights</h2>
      <ul>
        <li>You can view and correct your business data in the app at any time.</li>
        <li>You can revoke a client link, turn off auto-renew, delete a business, or delete your account in the app.</li>
        <li>You can ask for a copy of your data or ask a question about this policy by using the contact details on the Busyness home page.</li>
        <li>Depending on where you live, you may have more rights under local law, such as access, correction, deletion, or complaint to a data protection authority.</li>
      </ul>

      <h2>7. Children</h2>
      <p>Busyness is a business tool for adults. It is not directed to children under 16.</p>

      <h2>8. Changes</h2>
      <p>We may update this policy when the product or the law changes. The date at the top shows the latest version.</p>
    </>
  );
}

function TermsBody() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="legal-updated">Last updated: {UPDATED}</p>
      <p>These terms govern your use of Busyness. By creating an account or paying for a plan, you agree to them.</p>

      <h2>1. What Busyness is</h2>
      <p>
        Busyness is a business analysis and growth planning tool for advisors and business owners. It turns the numbers
        you enter into reports, product-level profit views, dashboards, and action plans.
      </p>
      <p>
        <strong>Decision support only.</strong> Reports and answers are estimates based on the data you provide. They are
        not audited accounts, and they are not legal, tax, investment, or accounting advice. Check important decisions
        with a qualified professional.
      </p>

      <h2>2. Accounts</h2>
      <ul>
        <li>Give accurate account details and keep your password safe.</li>
        <li>You are responsible for activity under your account and for the business data you enter.</li>
        <li>Do not share your sign-in. Use the read-only client link to share a report.</li>
        <li>You may delete your account at any time in the Data Room.</li>
      </ul>

      <h2>3. Plans and payment</h2>
      <ul>
        <li><strong>Growth Diagnostic:</strong> one-time fee of USD 497 per business. Access runs for 7 days after payment is confirmed.</li>
        <li><strong>Boardroom Partner:</strong> USD 997 per month. Access runs for 30 days for each confirmed payment.</li>
        <li>New reviews stay locked until a confirmed payment. Payment can be by bank transfer or card when card checkout is enabled.</li>
        <li>Access dates are set only by a confirmed payment. The auto-renew setting records your request to continue. It never extends access by itself.</li>
        <li>Card subscriptions renew through Stripe until you turn off auto-renew or cancel. Turning off auto-renew stops the next charge and access ends at the end of the paid period.</li>
        <li>Fees shown before payment are the fees that apply. Contact us about billing questions or refunds before or after paying.</li>
      </ul>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>Use Busyness only for lawful business purposes and only with data you have the right to use.</li>
        <li>Do not try to bypass payment, copy the service, overload it, or access another account's records.</li>
        <li>Outbound calling: you must confirm that each contact is a lawful business contact and that you approve the single call. Calls may disclose an automated assistant where the law requires it.</li>
        <li>Do not use Busyness to mislead clients about results. Reports are illustrative and marked as decision support.</li>
      </ul>

      <h2>5. Client links and shared reports</h2>
      <p>
        A client link shows a read-only report view without your raw inputs. Any person with the link can open it while it
        is active. Revoke the link in the Data Room if it is shared by mistake.
      </p>

      <h2>6. Your data and the Google Sheet sync</h2>
      <p>
        You keep ownership of your business data. Busyness stores it encrypted and uses it only to run the service, as
        described in the <a href="/privacy">Privacy Policy</a>. If you connect your own Google Sheet, you choose when to
        send client records there. You control that sheet and its sharing settings.
      </p>

      <h2>7. Availability and changes</h2>
      <p>
        We work to keep Busyness available and accurate, but the service is provided as is. Features, plans, and
        providers may change. Third-party services such as Stripe, Resend, AI providers, Bland AI, and Google may be
        unavailable at times.
      </p>

      <h2>8. Ending use</h2>
      <p>
        You can stop using Busyness and delete your account at any time. We may suspend an account that breaks these
        terms or puts the service or other users at risk.
      </p>

      <h2>9. Liability</h2>
      <p>
        To the extent the law allows, Busyness is not liable for indirect or consequential losses, or for business
        decisions made from its reports. Nothing in these terms limits rights that local consumer law does not allow to
        be limited.
      </p>

      <h2>10. Contact</h2>
      <p>For questions about these terms, use the contact details on the Busyness home page.</p>
    </>
  );
}

export function LegalPage({ kind, meta }: { kind: "privacy" | "terms"; meta: MetaResponse | null }) {
  void meta;
  const title = kind === "privacy" ? "Privacy Policy" : "Terms of Service";
  return (
    <div className="legal-page">
      <header className="legal-nav">
        <Logo />
        <nav className="legal-nav-links">
          <a href="/privacy" className={kind === "privacy" ? "active" : ""}>Privacy Policy</a>
          <a href="/terms" className={kind === "terms" ? "active" : ""}>Terms of Service</a>
        </nav>
        <BackHome />
      </header>
      <main className="legal-main">
        <article className="glass legal-card">
          <span className="section-kicker"><ShieldCheck size={13} /> Busyness legal</span>
          {kind === "privacy" ? <PrivacyBody /> : <TermsBody />}
          <div className="legal-foot">
            <BackHome />
          </div>
        </article>
      </main>
      <footer className="landing-footer">
        <Logo compact />
        <p>Busyness · Senior business analyst and growth strategist for growing companies worldwide.</p>
        <span>Decision support, not audited accounts. © {new Date().getFullYear()} Busyness.</span>
      </footer>
    </div>
  );
}
