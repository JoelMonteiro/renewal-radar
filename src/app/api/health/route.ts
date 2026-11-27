import { connection } from "next/server";
import { checkAccess, errorResponse, getClient, MODEL } from "@/lib/ai";

/**
 * Diagnostics for deployments: shows how the API key arrived (never the key itself)
 * and makes a tiny test call. Protected by ACCESS_CODE when it is set.
 * Usage: /api/health?code=<ACCESS_CODE>
 */
export async function GET(req: Request) {
  await connection(); // always run at request time (never prerendered)
  try {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    if (url.searchParams.has("code")) headers.set("x-access-code", url.searchParams.get("code") ?? "");
    checkAccess(new Request(req.url, { headers }));

    const raw = process.env.ANTHROPIC_API_KEY ?? "";
    const key = {
      present: raw.length > 0,
      length: raw.length,
      prefix: raw.slice(0, 11),
      hasSpacesOrNewlines: /\s/.test(raw),
      hasQuotes: /["']/.test(raw),
    };

    let apiTest: string;
    try {
      await getClient().messages.create({ model: MODEL, max_tokens: 5, messages: [{ role: "user", content: "ping" }] });
      apiTest = "ok";
    } catch (err) {
      apiTest = err instanceof Error ? err.message : String(err);
    }

    return Response.json({ model: MODEL, key, apiTest });
  } catch (err) {
    return errorResponse(err);
  }
}
