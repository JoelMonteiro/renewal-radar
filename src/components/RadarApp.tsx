"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { importPortfolio } from "@/lib/portfolio-import";
import { buildClients, buildRenewals, startOfDay } from "@/lib/risk";
import { formatDate, formatDays, formatEur, formatEur0, formatPct } from "@/lib/format";
import type { Policy, RiskLevel } from "@/lib/types";
import { ClientPanel } from "./ClientPanel";
import { PolicyReader } from "./PolicyReader";
import { Button, Card, cn, ErrorNote, RiskBadge, Spinner } from "./ui";

type Window = 30 | 60 | 90 | 365;
type Tab = "radar" | "reader";

/**
 * Time assumptions for the "before / after" metric. Defaults to be validated
 * with real advisors; the user can change them on screen.
 */
const DEFAULT_MANUAL_MIN = 12;
const DEFAULT_APP_MIN = 2;

function useLocalSetting(key: string, initial: string) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from storage after mount
      if (stored !== null) setValue(stored);
    } catch {
      /* storage unavailable */
    }
  }, [key]);
  const update = useCallback(
    (v: string) => {
      setValue(v);
      try {
        window.localStorage.setItem(key, v);
      } catch {
        /* storage unavailable */
      }
    },
    [key],
  );
  return [value, update] as const;
}

export function RadarApp() {
  const [tab, setTab] = useState<Tab>("radar");
  const [policies, setPolicies] = useState<Policy[] | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [windowDays, setWindowDays] = useState<Window>(60);
  const [riskFilter, setRiskFilter] = useState<RiskLevel | "Todos">("Todos");
  const [branchFilter, setBranchFilter] = useState("Todos");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null); // policy number

  const [advisorName, setAdvisorName] = useLocalSetting("rr.advisorName", "");
  const [manualMin, setManualMin] = useLocalSetting("rr.manualMin", String(DEFAULT_MANUAL_MIN));
  const [appMin, setAppMin] = useLocalSetting("rr.appMin", String(DEFAULT_APP_MIN));

  const fileInput = useRef<HTMLInputElement>(null);
  // "Today" is fixed when a portfolio is loaded (an event), so renders stay pure.
  const [today, setToday] = useState<Date>(() => new Date(0));

  async function load(file: Blob, name: string) {
    setLoading(true);
    setError(null);
    try {
      const imported = await importPortfolio(file, name);
      setToday(startOfDay(new Date()));
      setPolicies(imported);
      setSourceName(name);
      setSelected(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function loadDemo() {
    const res = await fetch("/sample-portfolio.xlsx");
    await load(await res.blob(), "sample-portfolio.xlsx");
  }

  const renewals = useMemo(() => (policies ? buildRenewals(policies, today) : []), [policies, today]);
  const clients = useMemo(() => (policies ? buildClients(policies) : new Map()), [policies]);
  const branches = useMemo(() => [...new Set(renewals.map((r) => r.policy.branch))].sort(), [renewals]);

  const inWindow = useMemo(
    () => renewals.filter((r) => r.daysToRenewal >= -30 && r.daysToRenewal <= windowDays),
    [renewals, windowDays],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inWindow
      .filter((r) => riskFilter === "Todos" || r.riskLevel === riskFilter)
      .filter((r) => branchFilter === "Todos" || r.policy.branch === branchFilter)
      .filter((r) => !q || `${r.policy.clientName} ${r.policy.policyNumber} ${r.policy.insurer}`.toLowerCase().includes(q))
      .sort((a, b) => b.riskScore - a.riskScore || a.daysToRenewal - b.daysToRenewal);
  }, [inWindow, riskFilter, branchFilter, search]);

  const kpis = useMemo(() => {
    const high = inWindow.filter((r) => r.riskLevel === "Alto");
    const overdue = renewals.filter((r) => r.daysToRenewal < 0 && r.daysToRenewal >= -30);
    const savedMin = inWindow.length * Math.max(0, Number(manualMin) - Number(appMin));
    return {
      count: inWindow.length,
      premium: inWindow.reduce((s, r) => s + r.policy.renewalPremium, 0),
      highCount: high.length,
      premiumAtRisk: high.reduce((s, r) => s + r.policy.renewalPremium, 0),
      overdue: overdue.length,
      savedHours: Math.round(savedMin / 6) / 10,
      manualHours: Math.round((inWindow.length * Number(manualMin)) / 6) / 10,
    };
  }, [inWindow, renewals, manualMin, appMin]);

  const selectedItem = selected ? renewals.find((r) => r.policy.policyNumber === selected) : undefined;
  const selectedClient = selectedItem ? clients.get(selectedItem.policy.clientId) : undefined;
  const closePanel = useCallback(() => setSelected(null), []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-[#0f2a44] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-teal-500/20 ring-2 ring-teal-400">
              <span className="h-3 w-3 animate-ping rounded-full bg-teal-300" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">Radar de Renovações</h1>
              <p className="text-xs text-teal-100/80">Quem renova, quem está em risco e o que dizer a cada cliente</p>
            </div>
          </div>
          <nav className="flex gap-1 rounded-lg bg-white/10 p-1 text-sm">
            {([["radar", "Radar"], ["reader", "Leitor de apólices"]] as [Tab, string][]).map(([t, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn("rounded-md px-3 py-1.5", tab === t ? "bg-white text-[#0f2a44]" : "text-white/80 hover:text-white")}
              >
                {label}
              </button>
            ))}
          </nav>
          <label className="flex items-center gap-2 text-xs text-white/80">
            Mediador
            <input
              value={advisorName}
              onChange={(e) => setAdvisorName(e.target.value)}
              placeholder="O seu nome (assinatura)"
              className="w-44 rounded-md bg-white/10 px-2 py-1 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-teal-300"
            />
          </label>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {tab === "reader" && (
          <div className="mx-auto max-w-4xl space-y-4">
            <div>
              <h2 className="text-xl font-semibold">Leitor de apólices</h2>
              <p className="text-sm text-slate-600">Resumo em linguagem simples, respostas com a cláusula citada e comparação com a proposta de renovação.</p>
            </div>
            <PolicyReader />
          </div>
        )}

        {tab === "radar" && (
          <>
            <input
              ref={fileInput}
              type="file"
              accept=".xlsx,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) load(f, f.name);
              }}
            />

            {!policies && (
              <Card className="mx-auto max-w-2xl p-8 text-center">
                <h2 className="text-xl font-semibold">Carregue a sua carteira</h2>
                <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                  Exporte a carteira do seu sistema para Excel ou CSV (uma linha por apólice). O ficheiro é lido no seu
                  navegador — os dados da carteira não são enviados para nenhum servidor.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button onClick={() => fileInput.current?.click()} disabled={loading}>
                    {loading ? <Spinner /> : "📂"} Carregar Excel / CSV
                  </Button>
                  <Button variant="secondary" onClick={loadDemo} disabled={loading}>Usar carteira de demonstração</Button>
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Modelo: <a className="underline" href="/sample-portfolio.xlsx" download>sample-portfolio.xlsx</a> ·{" "}
                  <a className="underline" href="/sample-portfolio.csv" download>sample-portfolio.csv</a>
                </p>
                <div className="mt-4"><ErrorNote message={error} /></div>
              </Card>
            )}

            {policies && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-600">
                    <strong>{policies.length}</strong> apólices · <strong>{clients.size}</strong> clientes · {sourceName} · hoje {formatDate(today)}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => fileInput.current?.click()}>Trocar carteira</Button>
                  </div>
                </div>
                <ErrorNote message={error} />

                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <p className="text-xs uppercase tracking-wide text-slate-500">Renovações ({windowDays === 365 ? "12 meses" : `${windowDays} dias`})</p>
                    <p className="mt-1 text-3xl font-semibold">{kpis.count}</p>
                    <p className="text-sm text-slate-500">{formatEur0(kpis.premium)} em prémios</p>
                  </Card>
                  <Card className="border-red-200">
                    <p className="text-xs uppercase tracking-wide text-red-700">Em risco alto</p>
                    <p className="mt-1 text-3xl font-semibold text-red-700">{kpis.highCount}</p>
                    <p className="text-sm text-slate-500">{formatEur0(kpis.premiumAtRisk)} de prémio em risco</p>
                  </Card>
                  <Card>
                    <p className="text-xs uppercase tracking-wide text-slate-500">Já passaram da data</p>
                    <p className={cn("mt-1 text-3xl font-semibold", kpis.overdue > 0 && "text-amber-600")}>{kpis.overdue}</p>
                    <p className="text-sm text-slate-500">nos últimos 30 dias</p>
                  </Card>
                  <Card className="border-teal-200">
                    <p className="text-xs uppercase tracking-wide text-teal-700">Tempo poupado</p>
                    <p className="mt-1 text-3xl font-semibold text-teal-700">≈ {kpis.savedHours.toLocaleString("pt-PT")} h</p>
                    <p className="text-xs text-slate-500">
                      {kpis.manualHours.toLocaleString("pt-PT")} h à mão → {(Math.round((kpis.manualHours - kpis.savedHours) * 10) / 10).toLocaleString("pt-PT")} h com o radar ·{" "}
                      <input aria-label="Minutos por renovação à mão" value={manualMin} onChange={(e) => setManualMin(e.target.value.replace(/\D/g, ""))} className="w-7 rounded border border-slate-200 text-center" /> min →{" "}
                      <input aria-label="Minutos por renovação com o radar" value={appMin} onChange={(e) => setAppMin(e.target.value.replace(/\D/g, ""))} className="w-7 rounded border border-slate-200 text-center" /> min por renovação
                    </p>
                  </Card>
                </section>

                <section className="flex flex-wrap items-center gap-3">
                  <div className="flex rounded-lg bg-white p-1 ring-1 ring-slate-200">
                    {([30, 60, 90, 365] as Window[]).map((w) => (
                      <button
                        key={w}
                        onClick={() => setWindowDays(w)}
                        className={cn("rounded-md px-3 py-1 text-sm", windowDays === w ? "bg-[#0f2a44] text-white" : "text-slate-600 hover:bg-slate-100")}
                      >
                        {w === 365 ? "12 meses" : `${w} dias`}
                      </button>
                    ))}
                  </div>
                  <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as RiskLevel | "Todos")} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
                    <option value="Todos">Todos os riscos</option>
                    <option value="Alto">Risco alto</option>
                    <option value="Médio">Risco médio</option>
                    <option value="Baixo">Risco baixo</option>
                  </select>
                  <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
                    <option value="Todos">Todos os ramos</option>
                    {branches.map((b) => <option key={b}>{b}</option>)}
                  </select>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Procurar cliente, apólice, seguradora…"
                    className="min-w-60 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-teal-500 focus:outline-none"
                  />
                </section>

                <Card className="overflow-x-auto p-0">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2">Risco</th>
                        <th className="px-4 py-2">Cliente</th>
                        <th className="px-4 py-2">Ramo · Seguradora</th>
                        <th className="px-4 py-2">Renovação</th>
                        <th className="px-4 py-2 text-right">Prémio</th>
                        <th className="px-4 py-2">Porquê</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visible.map((r) => (
                        <tr
                          key={r.policy.policyNumber}
                          onClick={() => setSelected(r.policy.policyNumber)}
                          className="cursor-pointer hover:bg-teal-50/60"
                        >
                          <td className="px-4 py-2"><RiskBadge level={r.riskLevel} score={r.riskScore} /></td>
                          <td className="px-4 py-2">
                            <div className="font-medium">{r.policy.clientName}</div>
                            <div className="text-xs text-slate-500">{r.clientPolicyCount} apólice{r.clientPolicyCount > 1 ? "s" : ""} · {r.policy.preferredChannel}</div>
                          </td>
                          <td className="px-4 py-2">
                            <div>{r.policy.branch}</div>
                            <div className="text-xs text-slate-500">{r.policy.insurer}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2">
                            <div>{formatDate(r.policy.renewalDate)}</div>
                            <div className={cn("text-xs", r.daysToRenewal < 0 ? "font-semibold text-amber-700" : r.daysToRenewal <= 15 ? "text-red-700" : "text-slate-500")}>
                              {formatDays(r.daysToRenewal)}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2 text-right">
                            <div>{formatEur(r.policy.renewalPremium)}</div>
                            <div className={cn("text-xs", r.premiumChangePct > 0 ? "text-red-700" : "text-emerald-700")}>{formatPct(r.premiumChangePct)}</div>
                          </td>
                          <td className="max-w-xs px-4 py-2 text-xs text-slate-600">
                            {r.riskFactors.filter((f) => f.points > 0).slice(0, 2).map((f) => f.label).join(" · ") || "—"}
                          </td>
                        </tr>
                      ))}
                      {!visible.length && (
                        <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Nenhuma renovação com estes filtros.</td></tr>
                      )}
                    </tbody>
                  </table>
                </Card>
                <p className="text-xs text-slate-500">
                  O risco é calculado por regras simples e visíveis (subida de prémio, sinistros, nº de apólices, antiguidade e sinais nas notas). Clique num cliente para ver o detalhe, gerar a mensagem e ler a apólice.
                </p>
              </>
            )}
          </>
        )}
      </main>

      {selectedItem && selectedClient && (
        <ClientPanel
          client={selectedClient}
          item={selectedItem}
          allItems={renewals}
          advisorName={advisorName}
          onSelectPolicy={setSelected}
          onClose={closePanel}
        />
      )}
    </div>
  );
}
