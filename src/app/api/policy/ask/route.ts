import { errorResponse, getClient, MODEL, pdfDocument } from "@/lib/ai";
import type { CitedAnswerPart } from "@/lib/types";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const anthropic = getClient(); // fails fast with a clear message if the key is missing
    const { pdfBase64, fileName, question } = (await req.json()) as {
      pdfBase64: string;
      fileName: string;
      question: string;
    };
    if (!question?.trim()) throw new Error("Escreva uma pergunta.");

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system:
        "És um analista de seguros português que ajuda um mediador a responder a clientes. Respondes em português de Portugal, com base EXCLUSIVAMENTE na apólice fornecida. Começa com uma resposta direta (Sim / Não / Depende) e depois explica em 2–4 frases, referindo as condições, limites e franquias aplicáveis. Se a apólice não responder à pergunta, diz isso claramente e sugere o que confirmar com a seguradora.",
      messages: [
        {
          role: "user",
          content: [pdfDocument(pdfBase64, fileName, true), { type: "text", text: question }],
        },
      ],
    });

    const parts: CitedAnswerPart[] = response.content
      .filter((b) => b.type === "text")
      .map((b) => ({
        text: b.text,
        citations: (b.citations ?? []).flatMap((c): CitedAnswerPart["citations"] =>
          c.type === "page_location"
            ? [{ citedText: c.cited_text, startPage: c.start_page_number, endPage: Math.max(c.start_page_number, c.end_page_number - 1) }]
            : "cited_text" in c
              ? [{ citedText: c.cited_text, startPage: null, endPage: null }]
              : [],
        ),
      }));

    return Response.json({ parts });
  } catch (err) {
    return errorResponse(err);
  }
}
