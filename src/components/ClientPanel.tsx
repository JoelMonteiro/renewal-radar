"use client";

import { useEffect } from "react";
import { formatDate, formatDays, formatEur, formatPct } from "@/lib/format";
import { DD_CANCELLATION_LIMIT, losesSplitPayment } from "@/lib/risk";
import { STATUSES, STATUS_STYLES, type RenewalStatus } from "@/lib/status";
import type { Client, RenewalItem } from "@/lib/types";
import { MessageComposer } from "./MessageComposer";
import { PolicyReader } from "./PolicyReader";
import { cn, RiskBadge } from "./ui";

export function ClientPanel({
  client,
  item,
  allItems,
  advisorName,
  status,
  onStatusChange,
  onSelectPolicy,
  onClose,
}: {
  client: Client;
  item: RenewalItem;
  allItems: RenewalItem[];
  advisorName: string;
  status: RenewalStatus;
  onStatusChange: (status: RenewalStatus) => void;
  onSelectPolicy: (policyNumber: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const clientItems = allItems
    .filter((i) => i.policy.clientId === client.id)
    .sort((a, b) => a.daysToRenewal - b.daysToRenewal);
  const p = item.policy;
  const splitLost = losesSplitPayment(p);
  const oneMoreAndLost = !splitLost && p.directDebitCancellations === DD_CANCELLATION_LIMIT - 1 && !/anual/i.test(p.paymentFrequency);

  // Client history across all of the client's policies
  const since = client.policies
    .map((x) => x.clientSince)
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime())[0];
  const totalClaims = client.policies.reduce((s, x) => s + x.claimsLast12Months, 0);
  const totalDdCancelled = client.policies.reduce((s, x) => s + x.directDebitCancellations, 0);
  const notes = [...new Set(client.policies.map((x) => x.notes).filter(Boolean))];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/30" onClick={onClose}>
      <aside
        className="h-full w-full max-w-3xl overflow-y-auto bg-slate-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Ficha de ${client.name}`}
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">{client.type} · {client.id}</p>
            <h2 className="text-xl font-semibold text-slate-900">{client.name}</h2>
            <p className="break-all text-sm text-slate-600 sm:break-normal">
              {client.phone} · {client.email} · prefere <strong>{client.preferredChannel}</strong>
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar">✕</button>
        </header>

        <div className="space-y-6 p-4 sm:p-6">
          {splitLost && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <p className="font-semibold">💳 Atenção ao pagamento: este cliente vai perder o fracionamento</p>
              <p className="mt-1">
                Cancelou {p.directDebitCancellations} débitos diretos nos últimos 12 meses. Hoje paga em regime{" "}
                <strong>{p.paymentFrequency.toLowerCase()}</strong>, mas na renovação de {formatDate(p.renewalDate)} só poderá pagar{" "}
                <strong>anualmente: {formatEur(p.renewalPremium)} de uma vez</strong>. Avise-o antes, para não ser surpreendido.
              </p>
            </div>
          )}
          {oneMoreAndLost && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              💳 1 débito direto cancelado nos últimos 12 meses: se cancelar mais um, perde o pagamento {p.paymentFrequency.toLowerCase()}.
            </div>
          )}
          <section className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Estado desta renovação · {p.branch}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  onClick={() => onStatusChange(st)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-sm font-medium ring-1 transition",
                    status === st ? STATUS_STYLES[st] + " ring-2" : "bg-white text-slate-500 ring-slate-200 hover:bg-slate-50",
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Apólices do cliente</h3>
            <div className="space-y-2">
              {clientItems.map((ci) => (
                <button
                  key={ci.policy.policyNumber}
                  onClick={() => onSelectPolicy(ci.policy.policyNumber)}
                  className={cn(
                    "flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border bg-white px-4 py-2 text-left text-sm transition",
                    ci.policy.policyNumber === p.policyNumber ? "border-teal-500 ring-1 ring-teal-500" : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <span>
                    <span className="font-medium">{ci.policy.branch}</span>
                    <span className="text-slate-500"> · {ci.policy.insurer} · {ci.policy.policyNumber}</span>
                  </span>
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <span className="text-slate-600">{formatDate(ci.policy.renewalDate)}</span>
                    <RiskBadge level={ci.riskLevel} />
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Histórico do cliente</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-slate-500">Cliente desde</dt><dd className="font-medium">{since ? formatDate(since) : "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">Apólices</dt><dd className="font-medium">{client.policies.length}</dd></div>
              <div><dt className="text-xs text-slate-500">Sinistros 12M</dt><dd className="font-medium">{totalClaims}</dd></div>
              <div>
                <dt className="text-xs text-slate-500">Débitos diretos cancelados 12M</dt>
                <dd className={cn("font-medium", totalDdCancelled >= DD_CANCELLATION_LIMIT && "text-red-700")}>{totalDdCancelled}</dd>
              </div>
            </dl>
            {notes.length > 0 && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">📝 {notes.join(" · ")}</p>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Esta renovação</h3>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between"><dt>Renova</dt><dd className="font-medium">{formatDate(p.renewalDate)} ({formatDays(item.daysToRenewal)})</dd></div>
                <div className="flex justify-between"><dt>Prémio atual</dt><dd>{formatEur(p.currentPremium)}</dd></div>
                <div className="flex justify-between">
                  <dt>Prémio renovação</dt>
                  <dd className="font-medium">
                    {formatEur(p.renewalPremium)}{" "}
                    <span className={item.premiumChangePct > 0 ? "text-red-700" : "text-emerald-700"}>({formatPct(item.premiumChangePct)})</span>
                  </dd>
                </div>
                <div className="flex justify-between"><dt>Fracionamento</dt><dd>{p.paymentFrequency || "—"}</dd></div>
                <div className="flex justify-between"><dt>Sinistros 12M</dt><dd>{p.claimsLast12Months}</dd></div>
                <div className="flex justify-between">
                  <dt>Débitos diretos cancelados 12M</dt>
                  <dd className={splitLost ? "font-semibold text-red-700" : undefined}>{p.directDebitCancellations}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Risco de perda</h3>
                <RiskBadge level={item.riskLevel} score={item.riskScore} />
              </div>
              {item.riskFactors.length ? (
                <ul className="space-y-1 text-sm">
                  {item.riskFactors.map((f) => (
                    <li key={f.label} className="flex justify-between gap-2">
                      <span>{f.label}</span>
                      <span className={cn("font-mono text-xs", f.points > 0 ? "text-red-700" : "text-emerald-700")}>
                        {f.points > 0 ? "+" : ""}{f.points}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Sem sinais de risco.</p>
              )}
              {client.crossSell.length > 0 && (
                <>
                  <h4 className="mb-1 mt-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Oportunidades</h4>
                  <ul className="list-disc space-y-1 pl-5 text-sm">{client.crossSell.map((t) => <li key={t}>{t}</li>)}</ul>
                </>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Contactar o cliente</h3>
            <MessageComposer
              key={p.policyNumber}
              client={client}
              item={item}
              advisorName={advisorName}
              onContacted={() => status === "Por contactar" && onStatusChange("Contactado")}
            />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Apólice · {p.branch}</h3>
            <PolicyReader key={p.policyNumber} compact />
          </section>
        </div>
      </aside>
    </div>
  );
}
