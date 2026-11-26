import { errorResponse, getClient, MODEL, parseJsonResponse, pdfDocument } from "@/lib/ai";
import type { PolicyComparison } from "@/lib/types";

export const maxDuration = 120;

const SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", description: "Conclusão em 2 frases para o mediador" },
    premiumChange: { type: ["string", "null"], description: "Ex.: '412,30 € → 468,90 € (+13,7%)'" },
    differences: {
      type: "array",
      items: {
        type: "object",
        properties: {
          topic: { type: "string" },
          current: { type: "string" },
          renewal: { type: "string" },
          impact: { type: "string", enum: ["melhor", "pior", "neutro"], description: "Impacto para o cliente" },
        },
        required: ["topic", "current", "renewal", "impact"],
        additionalProperties: false,
      },
    },
    talkingPoints: { type: "array", items: { type: "string" }, description: "3–5 frases que o mediador pode usar com o cliente" },
  },
  required: ["verdict", "premiumChange", "differences", "talkingPoints"],
  additionalProperties: false,
};

export async function POST(req: Request) {
  try {
    const anthropic = getClient(); // fails fast with a clear message if the key is missing
    const { current, proposal } = (await req.json()) as {
      current: { pdfBase64: string; fileName: string };
      proposal: { pdfBase64: string; fileName: string };
    };
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system:
        "És um analista de seguros português que ajuda mediadores na renovação de apólices. Comparas dois documentos e identificas SÓ o que muda para o cliente: prémio, coberturas, capitais, franquias, exclusões, condições. Português de Portugal. Nunca inventes: se algo não estiver num dos documentos, escreve 'não indicado'.",
      messages: [
        {
          role: "user",
          content: [
            pdfDocument(current.pdfBase64, `ATUAL — ${current.fileName}`),
            pdfDocument(proposal.pdfBase64, `NOVA PROPOSTA — ${proposal.fileName}`),
            { type: "text", text: "Compara a apólice ATUAL com a NOVA PROPOSTA. Lista as diferenças relevantes (máx. 12), da mais para a menos importante." },
          ],
        },
      ],
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
    });
    return Response.json(parseJsonResponse<PolicyComparison>(response));
  } catch (err) {
    return errorResponse(err);
  }
}
