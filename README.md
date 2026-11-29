# Radar de Renovações

[![CI](https://github.com/JoelMonteiro/renewal-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/JoelMonteiro/renewal-radar/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Live demo](https://img.shields.io/badge/demo-renewal--radar--chi.vercel.app-0f2a44)](https://renewal-radar-chi.vercel.app/)

**AI renewal radar and policy reader for insurance advisors** (*mediadores de seguros*), built for the **FRANK Hackathon — Winter 2026**, *AI Business Analyst* challenge.

Every month, advisors spend hours preparing renewals: finding which policies renew, guessing which clients may leave, reading long policy documents to answer *"am I covered?"*, and writing one message per client. Radar de Renovações does most of that work: it ranks upcoming renewals by churn risk with the reasons shown, drafts the message for each client, and reads policies so the advisor can answer with the exact clause.

🔗 **Live demo:** https://renewal-radar-chi.vercel.app/ — click **"Usar carteira de demonstração"**. The AI features ask for an access code (available on request).

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Churn-risk rules](#churn-risk-rules)
- [Running locally](#running-locally)
- [Deployment](#deployment)
- [Continuous integration](#continuous-integration)
- [Demo data](#demo-data)
- [Privacy and security](#privacy-and-security)
- [Advisor feedback](#advisor-feedback)
- [Hackathon documents](#hackathon-documents)
- [Authors](#authors)
- [License](#license)

---

## Features

### 1. Renewal radar
- Import the portfolio exported from the advisor's software (**Excel or CSV**, one row per policy). Column headers are matched loosely: accents, case and English names are accepted.
- Renewals in the next **30 / 60 / 90 days or 12 months**, ranked by **churn risk (0–100)**. Every point is explained, so the advisor can trust and challenge the score (see [rules](#churn-risk-rules)).
- Filters by status, risk level, line of business and free-text search.
- Dashboard: renewals and premiums in the window, high-risk premium, overdue renewals and **estimated hours saved** (the before/after assumptions are editable on screen).

### 2. Client panel
- All of the client's policies, **client history** (client since, claims, cancelled direct debits, notes), risk factors and **cross-sell hints** based on what the client does not have.
- **Payment alert:** a client who paid in instalments and cancelled the direct debit twice can only pay annually at renewal. The panel warns the advisor *before* the renewal, with the amount due in one payment. This feature came from an advisor interview ([see below](#advisor-feedback)).

### 3. AI client messages
- Claude drafts a **WhatsApp message, email or call script** in European Portuguese, in a friendly or formal tone, using only the client's real data (premium change, claims, payment situation, risk factors, cross-sell).
- One click opens **WhatsApp** (`wa.me`) or the **email client** with the text ready. Sending or copying marks the renewal as *contacted*.

### 4. Policy reader
- Upload a policy PDF to get a **plain-language summary**: coverages, insured amounts, deductibles, key exclusions and points of attention.
- **Ask questions** (*"Em caso de acidente, o que fica coberto?"*) and get answers with the **cited clause and page**.
- **Compare** the current policy with the renewal notice: what changes for the client (better / worse) and talking points for the conversation.

### 5. Daily follow-up
- Each renewal has a status: *Por contactar → Contactado → Renovado / Perdido*. The default view shows only pending renewals, so the radar works as the advisor's daily to-do list.
- The dashboard shows progress and the **retention rate** of the period.

### 6. Mobile-ready
- On small screens the table becomes a list of cards, so the advisor can use it on the phone.

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (advisor)"]
        UI["Next.js UI<br/>React client components"]
        Import["Portfolio import<br/>read-excel-file · papaparse"]
        Risk["Risk engine<br/>src/lib/risk.ts"]
        Store[("localStorage<br/>statuses · settings")]
    end
    subgraph Server["Next.js route handlers (Vercel functions)"]
        Msg["/api/message"]
        Sum["/api/policy/summary"]
        Ask["/api/policy/ask"]
        Cmp["/api/policy/compare"]
        Health["/api/health"]
        Guard["Access code check<br/>src/lib/ai.ts"]
    end
    Claude["Claude API<br/>Anthropic"]

    Import -->|policies| Risk --> UI
    UI <--> Store
    UI -->|"one client's renewal data"| Msg
    UI -->|"policy PDF (base64)"| Sum & Ask & Cmp
    Msg & Sum & Ask & Cmp --> Guard --> Claude
    Health --> Guard
```

**Design decisions**

| Decision | Why |
|---|---|
| The portfolio is parsed **in the browser** | The client list never leaves the advisor's computer. Only the data of the client being worked on is sent, and only when an AI action is used. |
| **Rule-based** churn risk instead of an ML model | Transparent and explainable: each point has a visible reason. No training data is needed, and the weights are easy to tune with advisors. |
| Claude **structured outputs** (JSON schema) for summaries, comparisons and messages | The UI gets typed, predictable data with no fragile text parsing. |
| Claude **PDF citations** for Q&A | Answers point to the exact clause and page, which advisors need to trust them. |
| **Access code** on the AI routes | A public demo link cannot be used by anyone else to spend the API credit. |
| **No database** (state in `localStorage`) | Enough for a single-advisor prototype; a multi-user version would add authentication and a database. |

**Tech stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · `@anthropic-ai/sdk` · `read-excel-file` · `papaparse` · Vercel · GitHub Actions.

**Project structure**

```
src/
  app/
    page.tsx                  # entry point → RadarApp
    api/message/              # renewal message (WhatsApp / email / call script)
    api/policy/summary/       # PDF → structured summary
    api/policy/ask/           # question → answer with cited clauses
    api/policy/compare/       # current policy vs renewal notice
    api/health/               # deployment diagnostics (protected)
  components/
    RadarApp.tsx              # dashboard, filters, table / mobile cards
    ClientPanel.tsx           # client panel: history, risk, status, message, policy
    MessageComposer.tsx       # AI message + WhatsApp / email links
    PolicyReader.tsx          # summary, Q&A with citations, comparison
  lib/
    risk.ts                   # churn-risk rules, payment alert, cross-sell hints
    portfolio-import.ts       # Excel/CSV import with flexible headers
    status.ts                 # renewal follow-up status (localStorage)
    ai.ts                     # Claude client, access code, error handling (server only)
    client-api.ts             # browser → API calls, access code prompt
public/
  sample-portfolio.xlsx|csv   # fictional demo portfolio
  demo-policies/*.pdf         # fictional policy PDFs
```

---

## Churn-risk rules

The score starts at 0 and is clamped to 0–100. **High ≥ 45 · Medium 25–44 · Low < 25.**

| Signal | Points |
|---|---|
| Premium increases ≥ 15% at renewal | +35 |
| Premium increases 8–15% | +20 |
| Premium increases 4–8% | +8 |
| Premium decreases | −5 |
| Pays in instalments and cancelled ≥ 2 direct debits in 12 months (will only be able to pay annually) | +20 |
| 1 cancelled direct debit in 12 months (one more and the instalments are lost) | +5 |
| ≥ 2 claims in the last 12 months | +15 |
| 1 claim in the last 12 months | +5 |
| Client has only this policy with the advisor | +15 |
| Client has ≥ 3 policies | −10 |
| Client for less than 2 years | +10 |
| Client for more than 8 years | −10 |
| Advisor's notes mention price | +20 |
| Notes mention competitors / comparing offers | +20 |
| Notes mention complaints or dissatisfaction | +20 |

The weights are starting assumptions, partly validated in an interview with an advisor, and are defined in [`src/lib/risk.ts`](src/lib/risk.ts).

---

## Running locally

**Requirements:** Node.js 20.9 or later (tested with Node 24 and 26), npm, and a Claude API key from the [Anthropic Console](https://console.anthropic.com) (*API keys → Create key → "Somewhere else"*).

```bash
git clone https://github.com/JoelMonteiro/renewal-radar.git
cd renewal-radar
npm install

# create your local environment file (never commit it)
cp .env.example .env.local          # Windows PowerShell: Copy-Item .env.example .env.local
# open .env.local and set ANTHROPIC_API_KEY to your own key

npm run dev
```

Open http://localhost:3000 and click **"Usar carteira de demonstração"**.

**Environment variables** (see [`.env.example`](.env.example)):

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude API key used by the server routes |
| `ACCESS_CODE` | No (recommended on public deployments) | When set, the AI features ask for this code once per browser |
| `ANTHROPIC_MODEL` | No | Overrides the default Claude model |

**Useful scripts**

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run build` / `npm start` | Production build / run it locally |

**Checking the setup:** open http://localhost:3000/api/health. It reports whether the key was loaded (length and prefix only, never the key itself) and makes a tiny test call (`"apiTest": "ok"`). When `ACCESS_CODE` is set, add `?code=<your code>`.

### Portfolio format

One row per policy. Required columns: **Cliente, Ramo, Seguradora, Prémio Atual (€), Data Renovação**. Optional: Nº Apólice, ID Cliente, Tipo Cliente, Telefone, Email, Canal Preferido, Prémio Renovação (€), Fracionamento, Cliente Desde, Sinistros 12M, Débitos Diretos Cancelados 12M, Notas. Use [`public/sample-portfolio.xlsx`](public/sample-portfolio.xlsx) as a template.

---

## Deployment

The app is deployed on **Vercel**, and every push to `main` triggers a new production deployment.

1. Import the GitHub repository in Vercel (framework detected automatically: Next.js).
2. In *Project → Settings → Environment Variables*, set `ANTHROPIC_API_KEY` and `ACCESS_CODE`. Use a key dedicated to the deployment, separate from the local one.
3. Deploy. Environment variable changes only apply after a redeploy.

Set a monthly spend limit in the Anthropic Console before sharing a public link.

---

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs on every push and pull request to `main`: `npm ci` → **lint** → **type check** → **build** (Node 24). The badge at the top shows the status of the latest run.

---

## Demo data

All demo data is **fictional**:

- `public/sample-portfolio.xlsx` / `.csv`: 150 clients and 302 policies with made-up names, `+351 9xx…` phone numbers and `@exemplo.pt` emails. Real insurer names are used only to make the portfolio realistic.
- `public/demo-policies/`: three policy PDFs from a **made-up insurer ("Atlântida Seguros")**, watermarked *"DOCUMENTO FICTÍCIO"*. They match two demo clients:
  - **Isabel Cunha Coelho:** motor policy plus a renewal notice with worse terms (to try the comparison). She pays monthly and cancelled two direct debits, so the payment alert shows.
  - **André Costa Coelho:** home policy without earthquake cover.

---

## Privacy and security

- The portfolio file is read **in the browser** and is not uploaded or stored on any server.
- Only the client being worked on is sent to the Claude API, and only when an AI action is used. Policy PDFs are sent only when uploaded by the user.
- Renewal statuses and settings stay in the browser's `localStorage`.
- API keys live only in `.env.local` (git-ignored) or in the hosting provider's environment variables. They are never sent to the browser.
- The AI routes can be protected with an access code, compared in constant time.

---

## Advisor feedback

The prototype was shown to a practising insurance advisor (quoted anonymously, with permission). The interview confirmed the problem: renewals take *"muito"* time, churn signals are complaints and premium increases, and renewal contacts happen by phone and, more and more, WhatsApp. She estimated about 10 minutes per renewal done by hand. After the demo she said she would use it (*"acho que me facilitava a vida e acabava por poupar algum tempo"*) and suggested a **client payment history**, because advisors only find out at renewal that a client lost the right to pay in instalments. This became the payment alert and the client history section.

## Hackathon documents

Written in European Portuguese, for the FRANK Hackathon submission:

- [`docs/report.md`](docs/report.md): report — the problem, the advisor interview, the solution, how it works, the before/after measurement and next steps.
- [`docs/video-script.md`](docs/video-script.md): script for the 2-minute demo video.

---

## Authors

**Joel Monteiro** — design and development · [GitHub](https://github.com/JoelMonteiro)

Built for the FRANK Hackathon (Winter 2026), with help from Claude (Anthropic) as a coding assistant.

## License

[MIT](LICENSE) © 2026 Joel Monteiro
