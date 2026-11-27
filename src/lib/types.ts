export type Channel = "WhatsApp" | "Email" | "Telefone";

/** One insurance policy (one row of the advisor's portfolio spreadsheet). */
export interface Policy {
  policyNumber: string;
  clientId: string;
  clientName: string;
  clientType: "Particular" | "Empresa";
  phone: string;
  email: string;
  preferredChannel: Channel;
  branch: string;
  insurer: string;
  currentPremium: number;
  renewalPremium: number;
  paymentFrequency: string;
  renewalDate: Date;
  clientSince: Date | null;
  claimsLast12Months: number;
  /** Direct debits the client cancelled in the last 12 months (insurers usually drop split payments after 2). */
  directDebitCancellations: number;
  notes: string;
}

export type RiskLevel = "Alto" | "Médio" | "Baixo";

export interface RiskFactor {
  label: string;
  points: number;
}

/** A policy enriched with everything the radar computes about it. */
export interface RenewalItem {
  policy: Policy;
  daysToRenewal: number;
  premiumChangePct: number;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: RiskFactor[];
  clientPolicyCount: number;
}

export interface Client {
  id: string;
  name: string;
  type: Policy["clientType"];
  phone: string;
  email: string;
  preferredChannel: Channel;
  policies: Policy[];
  crossSell: string[];
}

/** Structured summary of an insurance policy document, produced by the AI. */
export interface PolicySummary {
  insurer: string;
  product: string;
  branch: string;
  policyNumber: string | null;
  policyHolder: string | null;
  startDate: string | null;
  renewalDate: string | null;
  premium: string | null;
  plainLanguageSummary: string;
  coverages: { name: string; insuredAmount: string | null; deductible: string | null; notes: string | null }[];
  keyExclusions: string[];
  pointsOfAttention: string[];
}

export interface PolicyComparison {
  verdict: string;
  premiumChange: string | null;
  differences: { topic: string; current: string; renewal: string; impact: "melhor" | "pior" | "neutro" }[];
  talkingPoints: string[];
}

export interface CitedAnswerPart {
  text: string;
  citations: { citedText: string; startPage: number | null; endPage: number | null }[];
}
