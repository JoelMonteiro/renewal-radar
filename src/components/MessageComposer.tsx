"use client";

import { useState } from "react";
import { postJson, timed } from "@/lib/client-api";
import { formatDate, mailtoLink, whatsappLink } from "@/lib/format";
import { losesSplitPayment } from "@/lib/risk";
import type { Channel, Client, RenewalItem } from "@/lib/types";
import { Button, cn, ErrorNote, LinkButton, Spinner } from "./ui";

interface Draft {
  subject: string;
  message: string;
  rationale: string;
}

export function MessageComposer({
  client,
  item,
  advisorName,
  onContacted,
}: {
  client: Client;
  item: RenewalItem;
  advisorName: string;
  /** Called when the advisor sends or copies the message (marks the renewal as contacted). */
  onContacted?: () => void;
}) {
  const [channel, setChannel] = useState<Channel>(client.preferredChannel);
  const [tone, setTone] = useState<"próximo" | "formal">(client.type === "Empresa" ? "formal" : "próximo");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);

  const p = item.policy;

  async function generate() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const { result, seconds: took } = await timed(() => postJson<Draft>("/api/message", {
        channel,
        tone,
        advisorName,
        client: {
          name: client.name,
          type: client.type,
          clientSince: p.clientSince ? formatDate(p.clientSince) : null,
        },
        renewal: {
          branch: p.branch,
          insurer: p.insurer,
          renewalDate: formatDate(p.renewalDate),
          currentPremium: p.currentPremium,
          renewalPremium: p.renewalPremium,
          premiumChangePct: item.premiumChangePct,
          paymentFrequency: p.paymentFrequency,
          claimsLast12Months: p.claimsLast12Months,
          directDebitCancellations: p.directDebitCancellations,
          losesSplitPayment: losesSplitPayment(p),
          riskFactors: item.riskFactors.map((f) => f.label),
          notes: client.policies.map((x) => x.notes).filter(Boolean).join(" | "),
        },
        otherPolicies: client.policies
          .filter((x) => x.policyNumber !== p.policyNumber)
          .map((x) => `${x.branch} (${x.insurer})`),
        crossSell: client.crossSell,
      }));
      setDraft(result);
      setSeconds(took);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const pill = (active: boolean) =>
    cn("rounded-full px-3 py-1 text-xs font-medium ring-1", active ? "bg-teal-600 text-white ring-teal-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {(["WhatsApp", "Email", "Telefone"] as Channel[]).map((c) => (
          <button key={c} className={pill(channel === c)} onClick={() => setChannel(c)}>
            {c === "Telefone" ? "Guião de chamada" : c}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-slate-200" />
        {(["próximo", "formal"] as const).map((t) => (
          <button key={t} className={pill(tone === t)} onClick={() => setTone(t)}>
            Tom {t}
          </button>
        ))}
      </div>

      <Button onClick={generate} disabled={busy}>
        {busy ? <><Spinner /> A escrever…</> : draft ? "↻ Gerar outra versão" : "✨ Gerar mensagem de renovação"}
      </Button>

      <ErrorNote message={error} />

      {draft && (
        <div className="space-y-2">
          {channel === "Email" && (
            <input
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium"
            />
          )}
          <textarea
            value={draft.message}
            onChange={(e) => setDraft({ ...draft, message: e.target.value })}
            rows={channel === "WhatsApp" ? 7 : 11}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-teal-500 focus:outline-none"
          />
          <p className="text-xs text-slate-500">
            💡 {draft.rationale} {seconds !== null && <span className="text-slate-400">· gerada em {seconds}s</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            {channel === "WhatsApp" && client.phone && (
              <LinkButton href={whatsappLink(client.phone, draft.message)} newTab onClick={onContacted}>Abrir no WhatsApp</LinkButton>
            )}
            {channel === "Email" && client.email && (
              <LinkButton href={mailtoLink(client.email, draft.subject, draft.message)} onClick={onContacted}>Abrir no email</LinkButton>
            )}
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(channel === "Email" ? `${draft.subject}\n\n${draft.message}` : draft.message);
                setCopied(true);
                onContacted?.();
              }}
            >
              {copied ? "✓ Copiado" : "Copiar"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
