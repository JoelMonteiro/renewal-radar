"use client";

import { useRef, useState } from "react";
import { loadPdf, postJson, timed, type LoadedPdf } from "@/lib/client-api";
import type { CitedAnswerPart, PolicyComparison, PolicySummary } from "@/lib/types";
import { Button, Card, cn, ErrorNote, Spinner } from "./ui";

const DEMO_PDFS = [
  { label: "Auto — condições particulares", href: "/demo-policies/auto-condicoes-particulares-2026.pdf" },
  { label: "Auto — aviso de renovação", href: "/demo-policies/auto-aviso-renovacao-2027.pdf" },
  { label: "Casa — condições particulares", href: "/demo-policies/casa-condicoes-particulares-2026.pdf" },
];

const SUGGESTED_QUESTIONS = [
  "Em caso de acidente, o que fica coberto?",
  "O que NÃO está coberto?",
  "Qual é a franquia e quando se aplica?",
  "Tem cobertura de quebra isolada de vidros?",
  "Cobre fenómenos sísmicos ou inundações?",
  "Tenho direito a veículo de substituição?",
];

function PdfPicker({ label, pdf, onLoaded, onError }: {
  label: string;
  pdf: LoadedPdf | null;
  onLoaded: (pdf: LoadedPdf) => void;
  onError: (msg: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onLoaded(await loadPdf(file));
          } catch (err) {
            onError((err as Error).message);
          }
        }}
      />
      <Button variant="secondary" onClick={() => input.current?.click()}>📄 {label}</Button>
      {pdf && (
        <span className="truncate text-sm text-slate-600" title={pdf.fileName}>
          {pdf.fileName} <span className="text-slate-400">({Math.round(pdf.sizeBytes / 1024)} KB)</span>
        </span>
      )}
    </div>
  );
}

function SummaryView({ s }: { s: PolicySummary }) {
  const facts: [string, string | null][] = [
    ["Seguradora", s.insurer],
    ["Produto", s.product],
    ["Ramo", s.branch],
    ["Apólice", s.policyNumber],
    ["Tomador", s.policyHolder],
    ["Início", s.startDate],
    ["Renovação", s.renewalDate],
    ["Prémio", s.premium],
  ];
  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-teal-50 p-3 text-sm leading-relaxed text-teal-950">{s.plainLanguageSummary}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
            <dd className="font-medium text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
      {s.coverages.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="py-1 pr-3">Cobertura</th><th className="py-1 pr-3">Capital</th><th className="py-1 pr-3">Franquia</th><th className="py-1">Notas</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {s.coverages.map((c, i) => (
                <tr key={i}>
                  <td className="py-1.5 pr-3 font-medium">{c.name}</td>
                  <td className="py-1.5 pr-3">{c.insuredAmount ?? "—"}</td>
                  <td className="py-1.5 pr-3">{c.deductible ?? "—"}</td>
                  <td className="py-1.5 text-slate-600">{c.notes ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {s.keyExclusions.length > 0 && (
          <div>
            <h4 className="mb-1 text-sm font-semibold text-red-800">⛔ Exclusões relevantes</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm">{s.keyExclusions.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        )}
        {s.pointsOfAttention.length > 0 && (
          <div>
            <h4 className="mb-1 text-sm font-semibold text-amber-800">⚠️ Pontos de atenção</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm">{s.pointsOfAttention.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        )}
      </div>
    </div>
  );
}

function AnswerView({ parts }: { parts: CitedAnswerPart[] }) {
  const sources: CitedAnswerPart["citations"] = [];
  const rendered = parts.map((p, i) => {
    const refs = p.citations.map((c) => {
      sources.push(c);
      return sources.length;
    });
    return (
      <span key={i}>
        {p.text}
        {refs.map((n) => (
          <sup key={n} className="ml-0.5 font-semibold text-teal-700">[{n}]</sup>
        ))}
      </span>
    );
  });
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{rendered}</p>
      {sources.length > 0 && (
        <ol className="space-y-2 border-t border-slate-100 pt-2 text-xs text-slate-600">
          {sources.map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="font-semibold text-teal-700">[{i + 1}]</span>
              <span>
                {s.startPage && (
                  <span className="mr-1 font-medium text-slate-800">
                    p. {s.startPage}{s.endPage && s.endPage > s.startPage ? `–${s.endPage}` : ""}:
                  </span>
                )}
                <q className="italic">{s.citedText.trim()}</q>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const IMPACT_STYLE = { melhor: "text-emerald-700", pior: "text-red-700", neutro: "text-slate-600" };
const IMPACT_ICON = { melhor: "▲", pior: "▼", neutro: "●" };

function ComparisonView({ c }: { c: PolicyComparison }) {
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-slate-50 p-3 text-sm">{c.verdict}</p>
      {c.premiumChange && <p className="text-sm"><span className="font-semibold">Prémio:</span> {c.premiumChange}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="py-1 pr-3">Tema</th><th className="py-1 pr-3">Atual</th><th className="py-1 pr-3">Proposta</th><th className="py-1">Cliente</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {c.differences.map((d, i) => (
              <tr key={i}>
                <td className="py-1.5 pr-3 font-medium">{d.topic}</td>
                <td className="py-1.5 pr-3">{d.current}</td>
                <td className="py-1.5 pr-3">{d.renewal}</td>
                <td className={cn("py-1.5 font-semibold", IMPACT_STYLE[d.impact])}>{IMPACT_ICON[d.impact]} {d.impact}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {c.talkingPoints.length > 0 && (
        <div>
          <h4 className="mb-1 text-sm font-semibold">💬 Como explicar ao cliente</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm">{c.talkingPoints.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

type Busy = null | "summary" | "ask" | "compare";


export function PolicyReader({ compact = false }: { compact?: boolean }) {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [proposal, setProposal] = useState<LoadedPdf | null>(null);
  const [summary, setSummary] = useState<PolicySummary | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ q: string; parts: CitedAnswerPart[] } | null>(null);
  const [comparison, setComparison] = useState<PolicyComparison | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<Record<string, number>>({});

  async function run<T>(kind: Exclude<Busy, null>, fn: () => Promise<T>, done: (r: T) => void) {
    setBusy(kind);
    setError(null);
    try {
      const { result, seconds } = await timed(fn);
      done(result);
      setElapsed((e) => ({ ...e, [kind]: seconds }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const summarise = (p: LoadedPdf) =>
    run("summary", () => postJson<PolicySummary>("/api/policy/summary", p), setSummary);

  const ask = (q: string) => {
    if (!pdf || !q.trim()) return;
    setQuestion(q);
    run("ask", () => postJson<{ parts: CitedAnswerPart[] }>("/api/policy/ask", { ...pdf, question: q }), (r) =>
      setAnswer({ q, parts: r.parts }),
    );
  };

  const compare = () => {
    if (!pdf || !proposal) return;
    run("compare", () => postJson<PolicyComparison>("/api/policy/compare", { current: pdf, proposal }), setComparison);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <PdfPicker
          label={pdf ? "Trocar apólice" : "Carregar apólice (PDF)"}
          pdf={pdf}
          onError={setError}
          onLoaded={(p) => {
            setPdf(p);
            setSummary(null);
            setAnswer(null);
            setComparison(null);
            summarise(p);
          }}
        />
        {!pdf && !compact && (
          <p className="text-sm text-slate-500">
            Condições gerais, especiais ou particulares. O resumo é gerado automaticamente e pode fazer perguntas sobre a apólice.
          </p>
        )}
        {!pdf && (
          <p className="text-xs text-slate-500">
            Sem apólice à mão? PDFs fictícios de demonstração:{" "}
            {DEMO_PDFS.map((d, i) => (
              <span key={d.href}>
                {i > 0 && " · "}
                <a className="underline hover:text-teal-700" href={d.href} download>{d.label}</a>
              </span>
            ))}
          </p>
        )}
      </div>

      <ErrorNote message={error} />

      {busy === "summary" && <p className="flex items-center gap-2 text-sm text-slate-600"><Spinner /> A ler a apólice…</p>}
      {summary && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">Resumo da apólice</h3>
            {elapsed.summary !== undefined && <span className="text-xs text-slate-400">lido em {elapsed.summary}s</span>}
          </div>
          <SummaryView s={summary} />
        </Card>
      )}

      {pdf && (
        <Card>
          <h3 className="mb-2 font-semibold">Perguntar à apólice</h3>
          <div className="mb-2 flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => ask(q)}
                disabled={busy !== null}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 hover:bg-teal-50 hover:text-teal-800 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ex.: O cliente está coberto se a máquina de lavar inundar o vizinho?"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
            <Button type="submit" disabled={busy !== null || !question.trim()}>
              {busy === "ask" ? <Spinner /> : "Perguntar"}
            </Button>
          </form>
          {answer && (
            <div className="mt-3 rounded-lg bg-slate-50 p-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {answer.q} {elapsed.ask !== undefined && <span className="font-normal normal-case">· {elapsed.ask}s</span>}
              </p>
              <AnswerView parts={answer.parts} />
            </div>
          )}
        </Card>
      )}

      {pdf && (
        <Card>
          <h3 className="mb-1 font-semibold">Comparar com a proposta de renovação</h3>
          <p className="mb-2 text-sm text-slate-500">Carregue a nova proposta / aviso de renovação para ver o que muda para o cliente.</p>
          <div className="flex flex-wrap items-center gap-2">
            <PdfPicker label={proposal ? "Trocar proposta" : "Carregar proposta (PDF)"} pdf={proposal} onLoaded={setProposal} onError={setError} />
            <Button onClick={compare} disabled={!proposal || busy !== null}>
              {busy === "compare" ? <><Spinner /> A comparar…</> : "Comparar"}
            </Button>
          </div>
          {comparison && <div className="mt-3"><ComparisonView c={comparison} /></div>}
        </Card>
      )}
    </div>
  );
}
