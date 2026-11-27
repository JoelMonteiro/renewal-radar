import { authorize, errorResponse, MODEL, parseJsonResponse } from "@/lib/ai";

export const maxDuration = 60;

interface MessageRequest {
  channel: "WhatsApp" | "Email" | "Telefone";
  tone: "próximo" | "formal";
  advisorName: string;
  client: { name: string; type: string; clientSince: string | null };
  renewal: {
    branch: string;
    insurer: string;
    renewalDate: string;
    currentPremium: number;
    renewalPremium: number;
    premiumChangePct: number;
    paymentFrequency: string;
    claimsLast12Months: number;
    directDebitCancellations: number;
    losesSplitPayment: boolean;
    riskFactors: string[];
    notes: string;
  };
  otherPolicies: string[];
  crossSell: string[];
}

const SYSTEM = `És o assistente de um mediador de seguros português. Escreves mensagens de renovação para os clientes do mediador, em português de Portugal (nunca português do Brasil: usa "você"/tratamento por nome, "telemóvel", "apólice", "prémio").

Objetivo: manter o cliente, de forma honesta e próxima.
Regras:
- Nunca inventes valores, coberturas ou descontos que não estejam nos dados.
- Se o prémio sobe, explica-o com naturalidade e mostra disponibilidade para rever a apólice (ajustar franquias, coberturas, comparar alternativas). Não peças desculpa em excesso.
- Se o cliente mostrou sinais de insatisfação (notas), reconhece-o sem citar as notas internas literalmente.
- Termina com um próximo passo concreto (ex.: "posso ligar-lhe na quinta à tarde?").
- WhatsApp: curto (máx. ~90 palavras), sem assunto, 1 emoji no máximo. Email: assunto + corpo até ~160 palavras. Telefone: um guião curto em tópicos para a chamada.
- Se o cliente vai perder o pagamento fracionado (débitos diretos cancelados), avisa-o com clareza e tato, ANTES da renovação: explica que na renovação só poderá pagar anualmente e o valor total, sem tom de acusação, e oferece-te para ajudar a planear (ex.: falar antes da data). Este aviso é prioritário face à venda cruzada.
- Menciona no máximo UMA oportunidade de venda cruzada, só se fizer sentido e de forma leve.
- Assina com o nome do mediador.`;

export async function POST(req: Request) {
  try {
    const anthropic = authorize(req); // checks the access code and the API key first
    const body = (await req.json()) as MessageRequest;
    const r = body.renewal;
    const facts = [
      `Canal: ${body.channel}. Tom: ${body.tone}.`,
      `Mediador: ${body.advisorName || "o seu mediador"}.`,
      `Cliente: ${body.client.name} (${body.client.type})${body.client.clientSince ? `, cliente desde ${body.client.clientSince}` : ""}.`,
      `Apólice a renovar: ${r.branch} na ${r.insurer}, renova a ${r.renewalDate}.`,
      `Prémio atual: ${r.currentPremium.toFixed(2)} €; prémio de renovação: ${r.renewalPremium.toFixed(2)} € (${r.premiumChangePct > 0 ? "+" : ""}${r.premiumChangePct}%). Fracionamento: ${r.paymentFrequency || "n/d"}.`,
      `Sinistros nos últimos 12 meses: ${r.claimsLast12Months}.`,
      `Débitos diretos cancelados nos últimos 12 meses: ${r.directDebitCancellations ?? 0}.${
        r.losesSplitPayment
          ? ` CONSEQUÊNCIA: na renovação o cliente perde o pagamento fracionado e só poderá pagar anualmente (${r.renewalPremium.toFixed(2)} € de uma vez).`
          : ""
      }`,
      `Fatores de risco de saída identificados: ${r.riskFactors.length ? r.riskFactors.join("; ") : "nenhum"}.`,
      `Notas internas do mediador (não citar literalmente): ${r.notes || "sem notas"}.`,
      `Outras apólices do cliente: ${body.otherPolicies.length ? body.otherPolicies.join("; ") : "nenhuma"}.`,
      `Oportunidades de venda cruzada: ${body.crossSell.length ? body.crossSell.join("; ") : "nenhuma"}.`,
    ].join("\n");

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1200,
      system: SYSTEM,
      messages: [{ role: "user", content: `Escreve a mensagem de renovação com base nestes dados:\n\n${facts}` }],
      output_config: {
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: {
              subject: { type: "string", description: "Assunto (só para email; vazio nos outros canais)" },
              message: { type: "string", description: "Texto pronto a enviar" },
              rationale: { type: "string", description: "Uma frase para o mediador: porque escolheste esta abordagem" },
            },
            required: ["subject", "message", "rationale"],
            additionalProperties: false,
          },
        },
      },
    });

    return Response.json(parseJsonResponse<{ subject: string; message: string; rationale: string }>(response));
  } catch (err) {
    return errorResponse(err);
  }
}
