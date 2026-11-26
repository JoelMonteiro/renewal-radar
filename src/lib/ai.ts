import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { MAX_PDF_BYTES } from "./limits";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

let client: Anthropic | null = null;

export class MissingApiKeyError extends Error {
  constructor() {
    super("Falta configurar a ANTHROPIC_API_KEY no ficheiro .env.local (ou nas variáveis de ambiente do servidor).");
  }
}

export function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new MissingApiKeyError();
  client ??= new Anthropic();
  return client;
}

/** Turns any error into a JSON response the UI can show in Portuguese. */
export function errorResponse(err: unknown): Response {
  console.error(err);
  if (err instanceof MissingApiKeyError) {
    return Response.json({ error: err.message }, { status: 500 });
  }
  if (err instanceof Anthropic.APIError) {
    const status = err.status ?? 502;
    const hint =
      status === 401 ? "A chave da API é inválida." :
      status === 429 ? "Demasiados pedidos à API — tente novamente dentro de momentos." :
      status === 400 ? "O pedido foi recusado pela API (o PDF pode ser demasiado grande ou estar protegido)." :
      "A API do Claude devolveu um erro.";
    return Response.json({ error: `${hint} (${status})` }, { status: 502 });
  }
  const message = err instanceof Error ? err.message : "Erro inesperado.";
  return Response.json({ error: message }, { status: 400 });
}

/** Extracts the first text block of a response and parses it as JSON. */
export function parseJsonResponse<T>(message: Anthropic.Message): T {
  const block = message.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("A resposta da IA veio vazia.");
  return JSON.parse(block.text) as T;
}

export function pdfDocument(base64: string, title: string, citations = false): Anthropic.DocumentBlockParam {
  if (!base64) throw new Error("Falta o PDF.");
  // base64 is ~4/3 of the original size
  if ((base64.length * 3) / 4 > MAX_PDF_BYTES) {
    throw new Error("O PDF é demasiado grande (máx. 3 MB). Experimente enviar só as condições particulares.");
  }
  return {
    type: "document",
    source: { type: "base64", media_type: "application/pdf", data: base64 },
    title,
    ...(citations ? { citations: { enabled: true } } : {}),
  };
}
