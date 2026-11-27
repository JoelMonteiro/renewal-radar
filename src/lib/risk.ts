import type { Client, Policy, RenewalItem, RiskFactor, RiskLevel } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Keywords in the advisor's notes that usually signal a client is
 * shopping around or unhappy. Matched case-insensitively.
 */
/** Cancelled direct debits after which insurers usually only accept annual payment. */
export const DD_CANCELLATION_LIMIT = 2;

/** True when the client pays in instalments but will only be allowed to pay annually at renewal. */
export function losesSplitPayment(policy: Policy): boolean {
  return policy.directDebitCancellations >= DD_CANCELLATION_LIMIT && !/anual/i.test(policy.paymentFrequency);
}

const CHURN_SIGNALS: { pattern: RegExp; label: string }[] = [
  { pattern: /barat|preço|preco|caro/i, label: "Mencionou preço nas notas" },
  { pattern: /proposta|concorr|outra seguradora|online|comparar/i, label: "Está a comparar com a concorrência" },
  { pattern: /reclam|insatisf|demora|queix/i, label: "Insatisfação registada nas notas" },
];

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS);
}

/**
 * Transparent, rule-based churn risk score (0–100).
 * Every point added is explained, so the advisor can trust (and challenge) it.
 */
export function scoreRenewal(policy: Policy, clientPolicyCount: number, today: Date, clientNotes = policy.notes): RenewalItem {
  const factors: RiskFactor[] = [];
  const add = (label: string, points: number) => factors.push({ label, points });

  const change = policy.currentPremium > 0
    ? (policy.renewalPremium - policy.currentPremium) / policy.currentPremium
    : 0;
  const pct = Math.round(change * 1000) / 10;

  if (change >= 0.15) add(`Prémio sobe ${pct}% na renovação`, 35);
  else if (change >= 0.08) add(`Prémio sobe ${pct}% na renovação`, 20);
  else if (change >= 0.04) add(`Prémio sobe ${pct}%`, 8);
  else if (change < 0) add(`Prémio desce ${Math.abs(pct)}%`, -5);

  if (policy.claimsLast12Months >= 2) add(`${policy.claimsLast12Months} sinistros nos últimos 12 meses`, 15);
  else if (policy.claimsLast12Months === 1) add("1 sinistro nos últimos 12 meses", 5);

  if (losesSplitPayment(policy)) {
    add(`Perde o fracionamento (${policy.directDebitCancellations} débitos diretos cancelados): só pode pagar anual`, 20);
  } else if (policy.directDebitCancellations === DD_CANCELLATION_LIMIT - 1 && !/anual/i.test(policy.paymentFrequency)) {
    add("1 débito direto cancelado: mais um e perde o fracionamento", 5);
  }

  if (clientPolicyCount === 1) add("Cliente só tem esta apólice consigo", 15);
  else if (clientPolicyCount >= 3) add(`Cliente fidelizado (${clientPolicyCount} apólices)`, -10);

  if (policy.clientSince) {
    const years = daysBetween(policy.clientSince, today) / 365;
    if (years < 2) add("Cliente recente (menos de 2 anos)", 10);
    else if (years > 8) add(`Cliente há ${Math.floor(years)} anos`, -10);
  }

  for (const signal of CHURN_SIGNALS) {
    if (clientNotes && signal.pattern.test(clientNotes)) add(signal.label, 20);
  }

  const score = Math.max(0, Math.min(100, factors.reduce((sum, f) => sum + f.points, 0)));
  const level: RiskLevel = score >= 45 ? "Alto" : score >= 25 ? "Médio" : "Baixo";

  return {
    policy,
    daysToRenewal: daysBetween(today, policy.renewalDate),
    premiumChangePct: pct,
    riskScore: score,
    riskLevel: level,
    riskFactors: factors.sort((a, b) => b.points - a.points),
    clientPolicyCount,
  };
}

export function buildRenewals(policies: Policy[], today: Date): RenewalItem[] {
  const countByClient = new Map<string, number>();
  const notesByClient = new Map<string, string>();
  for (const p of policies) {
    countByClient.set(p.clientId, (countByClient.get(p.clientId) ?? 0) + 1);
    // Notes are usually about the client, not one policy: apply them to all of the client's policies.
    if (p.notes) notesByClient.set(p.clientId, [notesByClient.get(p.clientId), p.notes].filter(Boolean).join(" | "));
  }
  return policies.map((p) =>
    scoreRenewal(p, countByClient.get(p.clientId) ?? 1, today, notesByClient.get(p.clientId) ?? ""),
  );
}

/** Simple, explainable cross-sell suggestions based on what the client does NOT have. */
export function crossSellFor(policies: Policy[]): string[] {
  const has = (branch: string) => policies.some((p) => p.branch === branch);
  const isCompany = policies[0]?.clientType === "Empresa";
  const tips: string[] = [];

  if (isCompany) {
    if (!has("Acidentes de Trabalho")) tips.push("Acidentes de Trabalho é obrigatório para empresas com trabalhadores — confirmar se está seguro noutro lado.");
    if (!has("Responsabilidade Civil")) tips.push("Sem Responsabilidade Civil: propor RC Exploração.");
    if (!has("Multirriscos Comercial")) tips.push("Sem Multirriscos Comercial: proteger instalações e recheio.");
    return tips;
  }

  if (has("Vida Crédito Habitação") && !has("Multirriscos Habitação")) {
    tips.push("Tem Vida Crédito Habitação mas não tem Multirriscos Habitação connosco.");
  } else if (has("Automóvel") && !has("Multirriscos Habitação")) {
    tips.push("Tem Automóvel mas não tem Multirriscos Habitação connosco: propor pacote.");
  }
  if (!has("Saúde") && policies.length >= 2) tips.push("Cliente fidelizado sem seguro de Saúde.");
  if (!has("Acidentes Pessoais") && has("Automóvel")) tips.push("Propor Acidentes Pessoais como complemento.");
  return tips.slice(0, 3);
}

export function buildClients(policies: Policy[]): Map<string, Client> {
  const clients = new Map<string, Client>();
  for (const p of policies) {
    let c = clients.get(p.clientId);
    if (!c) {
      c = {
        id: p.clientId,
        name: p.clientName,
        type: p.clientType,
        phone: p.phone,
        email: p.email,
        preferredChannel: p.preferredChannel,
        policies: [],
        crossSell: [],
      };
      clients.set(p.clientId, c);
    }
    c.policies.push(p);
  }
  for (const c of clients.values()) c.crossSell = crossSellFor(c.policies);
  return clients;
}
