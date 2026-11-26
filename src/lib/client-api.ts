/** Small browser-side helpers to call our API routes. */
import { MAX_PDF_BYTES } from "./limits";

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: `Erro ${res.status}` }));
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data as T;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1)); // strip "data:...;base64,"
    };
    reader.onerror = () => reject(new Error("Não foi possível ler o ficheiro."));
    reader.readAsDataURL(file);
  });
}

export interface LoadedPdf {
  fileName: string;
  pdfBase64: string;
  sizeBytes: number;
}

export async function loadPdf(file: File): Promise<LoadedPdf> {
  if (file.type && file.type !== "application/pdf") throw new Error("O ficheiro tem de ser um PDF.");
  if (file.size > MAX_PDF_BYTES) {
    throw new Error("O PDF tem mais de 3 MB. Experimente enviar só as condições particulares ou comprimir o PDF.");
  }
  return { fileName: file.name, pdfBase64: await fileToBase64(file), sizeBytes: file.size };
}

/** Runs an async call and reports how many seconds it took (shown in the UI as the "after" time). */
export async function timed<T>(fn: () => Promise<T>): Promise<{ result: T; seconds: number }> {
  const t0 = performance.now();
  const result = await fn();
  return { result, seconds: Math.round((performance.now() - t0) / 1000) };
}
