import Papa from "papaparse";
import { readSheet } from "read-excel-file/browser";
import type { Channel, Policy } from "./types";

type Field = keyof Policy;

/** Accepted column headers (normalised) for each field, in Portuguese and English. */
const HEADER_ALIASES: Record<Field, string[]> = {
  policyNumber: ["napolice", "apolice", "numeroapolice", "policy", "policynumber"],
  clientId: ["idcliente", "codigocliente", "clientid", "customerid"],
  clientName: ["cliente", "nome", "nomecliente", "tomador", "client", "name"],
  clientType: ["tipocliente", "tipo", "clienttype"],
  phone: ["telefone", "telemovel", "contacto", "phone"],
  email: ["email", "mail", "correioeletronico"],
  preferredChannel: ["canalpreferido", "canal", "channel"],
  branch: ["ramo", "produto", "branch", "lineofbusiness"],
  insurer: ["seguradora", "companhia", "insurer"],
  currentPremium: ["premioatual", "premioatual€", "premio", "currentpremium"],
  renewalPremium: ["premiorenovacao", "premiorenovacao€", "novopremio", "renewalpremium"],
  paymentFrequency: ["fracionamento", "periodicidade", "paymentfrequency"],
  renewalDate: ["datarenovacao", "renovacao", "vencimento", "renewaldate"],
  clientSince: ["clientedesde", "datainicio", "clientsince"],
  claimsLast12Months: ["sinistros12m", "sinistros", "claims", "claimslast12months"],
  directDebitCancellations: [
    "debitosdiretoscancelados12m", "debitosdiretoscancelados", "debitoscancelados", "ddcancelados",
    "directdebitcancellations",
  ],
  notes: ["notas", "observacoes", "obs", "notes"],
};

const REQUIRED: Field[] = ["clientName", "branch", "insurer", "currentPremium", "renewalDate"];

function normalise(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function mapHeaders(headers: string[]): Partial<Record<Field, number>> {
  const map: Partial<Record<Field, number>> = {};
  headers.forEach((h, idx) => {
    const n = normalise(String(h ?? ""));
    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as [Field, string[]][]) {
      if (map[field] === undefined && aliases.includes(n)) map[field] = idx;
    }
  });
  return map;
}

function toNumber(v: unknown): number {
  if (typeof v === "number") return v;
  if (v === null || v === undefined || v === "") return 0;
  // Accept "1.234,56", "1234,56", "1234.56" and "€ 1 234,56"
  let s = String(v).replace(/[€\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function toDate(v: unknown): Date | null {
  if (v instanceof Date) {
    // Spreadsheet dates come in as UTC midnight: keep the calendar day.
    return new Date(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate());
  }
  if (typeof v === "number") {
    // Excel serial date
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  if (typeof v === "string" && v.trim()) {
    const m = v.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); // dd/mm/yyyy
    if (m) {
      const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return new Date(year, Number(m[2]) - 1, Number(m[1]));
    }
    const iso = new Date(v);
    if (!Number.isNaN(iso.getTime())) return new Date(iso.getFullYear(), iso.getMonth(), iso.getDate());
  }
  return null;
}

function toChannel(v: unknown): Channel {
  const s = normalise(String(v ?? ""));
  if (s.includes("mail")) return "Email";
  if (s.includes("tel") || s.includes("phone")) return "Telefone";
  return "WhatsApp";
}

export class PortfolioImportError extends Error {}

function rowsToPolicies(rows: unknown[][]): Policy[] {
  const headerIndex = rows.findIndex((r) => r.filter((c) => c !== null && c !== "").length >= 3);
  if (headerIndex < 0) throw new PortfolioImportError("Não encontrei cabeçalhos no ficheiro.");
  const map = mapHeaders(rows[headerIndex].map((c) => String(c ?? "")));
  const missing = REQUIRED.filter((f) => map[f] === undefined);
  if (missing.length) {
    throw new PortfolioImportError(
      `Faltam colunas obrigatórias: ${missing.join(", ")}. Use a carteira de exemplo como modelo.`,
    );
  }

  const get = (row: unknown[], f: Field) => (map[f] === undefined ? undefined : row[map[f]!]);
  const policies: Policy[] = [];

  rows.slice(headerIndex + 1).forEach((row, i) => {
    const name = String(get(row, "clientName") ?? "").trim();
    const renewalDate = toDate(get(row, "renewalDate"));
    if (!name || !renewalDate) return; // skip empty / invalid rows
    const current = toNumber(get(row, "currentPremium"));
    const renewal = toNumber(get(row, "renewalPremium")) || current;
    policies.push({
      policyNumber: String(get(row, "policyNumber") ?? `LINHA-${i + 1}`),
      clientId: String(get(row, "clientId") ?? name),
      clientName: name,
      clientType: normalise(String(get(row, "clientType") ?? "")).startsWith("emp") ? "Empresa" : "Particular",
      phone: String(get(row, "phone") ?? ""),
      email: String(get(row, "email") ?? ""),
      preferredChannel: toChannel(get(row, "preferredChannel")),
      branch: String(get(row, "branch") ?? ""),
      insurer: String(get(row, "insurer") ?? ""),
      currentPremium: current,
      renewalPremium: renewal,
      paymentFrequency: String(get(row, "paymentFrequency") ?? ""),
      renewalDate,
      clientSince: toDate(get(row, "clientSince")),
      claimsLast12Months: Math.round(toNumber(get(row, "claimsLast12Months"))),
      directDebitCancellations: Math.round(toNumber(get(row, "directDebitCancellations"))),
      notes: String(get(row, "notes") ?? ""),
    });
  });

  if (!policies.length) throw new PortfolioImportError("O ficheiro não tem linhas válidas.");
  return policies;
}

export async function importPortfolio(file: File | Blob, fileName: string): Promise<Policy[]> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".xlsx")) {
    const rows = await readSheet(file);
    return rowsToPolicies(rows as unknown[][]);
  }
  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: true });
    return rowsToPolicies(parsed.data);
  }
  throw new PortfolioImportError("Formato não suportado. Use .xlsx ou .csv.");
}
