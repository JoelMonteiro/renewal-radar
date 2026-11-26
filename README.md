# Radar de Renovações

**AI renewal radar and policy reader for insurance advisors** — built for the FRANK Hackathon (Winter 2026, *AI Business Analyst* challenge).

Insurance advisors (*mediadores de seguros*) lose hours every month preparing renewals: checking which policies renew, guessing which clients may leave, reading long policy documents to answer "am I covered?", and writing one message per client. This tool does most of that work.

## What it does

1. **Renewal radar** — upload the portfolio export (Excel/CSV, one row per policy). The app lists renewals in the next 30/60/90 days, ranked by **churn risk** with the reasons shown (premium increase, claims, single-policy client, tenure, signals in the advisor's notes). The file is parsed in the browser; the portfolio is not uploaded to a server.
2. **Client messages** — for any renewal, Claude drafts a WhatsApp message, email or call script in European Portuguese, using the client's real data and risk factors. One click opens WhatsApp or the email client.
3. **Policy reader** — upload a policy PDF to get a plain-language summary (coverages, insured amounts, deductibles, key exclusions, points of attention), ask questions answered **with the cited clause and page**, and compare the current policy with the renewal proposal.
4. **Daily follow-up** — mark each renewal as *Por contactar → Contactado → Renovado / Perdido* (saved in the browser); sending or copying a message marks it as contacted automatically, and the dashboard shows progress and retention.
5. **Before / after** — the dashboard estimates hours saved per period (assumptions editable on screen); each AI action shows how long it took.

## Getting started

Requirements: Node.js 20.9+ and an [Anthropic API key](https://console.anthropic.com).

```bash
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
# edit .env.local and paste your key into ANTHROPIC_API_KEY=
npm run dev
```

Open http://localhost:3000 and click **"Usar carteira de demonstração"**.

The demo portfolio (`public/sample-portfolio.xlsx` / `.csv`) is **fictional**: 150 clients and 302 policies with made-up names, phones (`+351 9xx…`) and `@exemplo.pt` emails.

`public/demo-policies/` holds three **fictional** policy PDFs (watermarked, from the made-up insurer "Atlântida Seguros") that match two demo clients: Isabel Cunha Coelho (motor policy + renewal notice with worse terms, to try the comparison) and André Costa Coelho (home policy, without earthquake cover).

### Portfolio columns

| Column | Required | Example |
|---|---|---|
| Cliente | ✅ | Ana Silva Costa |
| Ramo | ✅ | Automóvel |
| Seguradora | ✅ | Fidelidade |
| Prémio Atual (€) | ✅ | 412,30 |
| Data Renovação | ✅ | 15/01/2027 |
| Prémio Renovação (€), Nº Apólice, ID Cliente, Tipo Cliente, Telefone, Email, Canal Preferido, Fracionamento, Cliente Desde, Sinistros 12M, Notas | optional | |

Headers are matched loosely (accents, case and English names are accepted).

## Tech

- Next.js (App Router) + TypeScript + Tailwind CSS
- Claude API (`@anthropic-ai/sdk`): structured outputs for summaries, comparisons and messages; PDF citations for Q&A
- `read-excel-file` and `papaparse` for client-side portfolio import

```
src/
  app/api/message          # renewal message (WhatsApp / email / call script)
  app/api/policy/summary   # PDF → structured summary
  app/api/policy/ask       # question → answer with cited clauses
  app/api/policy/compare   # current policy vs renewal proposal
  components/              # RadarApp, ClientPanel, MessageComposer, PolicyReader
  lib/risk.ts              # transparent churn-risk rules + cross-sell hints
  lib/portfolio-import.ts  # Excel/CSV import with flexible headers
```

## Deploy

Deploy on [Vercel](https://vercel.com): import the GitHub repository and set `ANTHROPIC_API_KEY` in *Project → Settings → Environment Variables*.

On a public link, also set `ACCESS_CODE`: the AI features then ask visitors for that code once (the rest of the app stays open), so nobody else spends your API credit. Set a monthly spend limit in the Anthropic console as well.

## License

[MIT](LICENSE) © 2026 Joel Monteiro
