/** Small browser-side helpers to call our API routes. */
import { MAX_PDF_BYTES } from "./limits";

const ACCESS_CODE_KEY = "rr.accessCode";

function readAccessCode(): string {
  try {
    return window.localStorage.getItem(ACCESS_CODE_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveAccessCode(code: string) {
  try {
    window.localStorage.setItem(ACCESS_CODE_KEY, code);
  } catch {
    /* storage unavailable: the code is asked again next time */
  }
}

async function send(url: string, body: unknown, accessCode: string): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-access-code": accessCode },
    body: JSON.stringify(body),
  });
}

/**
 * POSTs JSON to one of our API routes. If the deployment is protected by an access code,
 * asks for it once (then remembers it in this browser) and retries.
 */
export async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res = await send(url, body, readAccessCode());
  let data = await res.json().catch(() => ({ error: `Erro ${res.status}` }));

  if (res.status === 401 && data.code === "ACCESS_CODE_REQUIRED") {
    const code = window.prompt("Esta demo está protegida. Introduza o código de acesso:")?.trim();
    if (!code) throw new Error("É preciso o código de acesso para usar as funcionalidades de IA.");
    res = await send(url, body, code);
    data = await res.json().catch(() => ({ error: `Erro ${res.status}` }));
    // Remember the code as soon as the server accepts it, even if the AI call itself fails.
    if (data.code !== "ACCESS_CODE_REQUIRED") saveAccessCode(code);
  }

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
