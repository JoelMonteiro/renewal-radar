import { errorResponse, getClient, MODEL, parseJsonResponse, pdfDocument } from "@/lib/ai";
import type { PolicySummary } from "@/lib/types";

export const maxDuration = 120;

const nullableString = { type: ["string", "null"] };

const SCHEMA = {
  type: "object",
  properties: {
    insurer: { type: "string" },
    product: { type: "string", description: "Nome comercial do produto" },
    branch: { type: "string", description: "Ramo (ex.: Automóvel, Multirriscos Habitação, Saúde)" },
    policyNumber: nullableString,
    policyHolder: nullableString,
    startDate: nullableString,
    renewalDate: nullableString,
    premium: nullableString,
    plainLanguageSummary: { type: "string", description: "3–4 frases simples, como o mediador explicaria ao cliente" },
    coverages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          insuredAmount: nullableString,
          deductible: nullableString,
          notes: nullableString,
        },
        required: ["name", "insuredAmount", "deductible", "notes"],
        additionalProperties: false,
      },
    },
    keyExclusions: { type: "array", items: { type: "string" }, description: "As exclusões que mais surpreendem clientes" },
    pointsOfAttention: { type: "array", items: { type: "string" }, description: "Prazos, carências, franquias altas, obrigações do cliente" },
  },
  required: [
    "insurer", "product", "branch", "policyNumber", "policyHolder", "startDate", "renewalDate", "premium",
    "plainLanguageSummary", "coverages", "keyExclusions", "pointsOfAttention",
  ],
  additionalProperties: false,
};

export async function POST(req: Request) {
  try {
    const anthropic = getClient(); // fails fast with a clear message if the key is missing
    const { pdfBase64, fileName } = (await req.json()) as { pdfBase64: string; fileName: string };
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system:
        "És um analista de seguros português que ajuda mediadores. Lês apólices (condições gerais, especiais e particulares) e resumes o essencial em português de Portugal, de forma clara e fiel ao documento. Se um dado não estiver no documento, usa null — nunca inventes. Valores com unidade (€, %, dias).",
      messages: [
        {
          role: "user",
          content: [
            pdfDocument(pdfBase64, fileName),
            { type: "text", text: "Resume esta apólice para o mediador. Indica as coberturas principais (máx. 12), as exclusões mais relevantes (máx. 8) e os pontos de atenção (máx. 6)." },
          ],
        },
      ],
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
    });
    return Response.json(parseJsonResponse<PolicySummary>(response));
  } catch (err) {
    return errorResponse(err);
  }
}
