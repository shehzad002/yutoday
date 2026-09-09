import { V2_MISTRAL_COST_PER_1K } from "./config";

let aiCalls = 0;
let estimatedTokens = 0;

export function v2AiUsage() {
  return {
    aiCalls,
    estimatedTokens,
    estimatedAiCostUsd: (estimatedTokens / 1000) * V2_MISTRAL_COST_PER_1K,
  };
}

export function resetV2AiUsage() {
  aiCalls = 0;
  estimatedTokens = 0;
}

function extractJson(raw: string) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced?.[1] || raw).trim();
}

/** Fail-closed: returns null if no key or request fails — caller must HOLD. */
export async function v2CompleteJson(
  prompt: string,
  system: string,
  temperature = 0.2,
  modelOverride?: string,
): Promise<{ json: unknown; raw: string } | null> {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return null;

  aiCalls += 1;
  estimatedTokens += Math.ceil((prompt.length + system.length) / 4) + 800;

  const model = modelOverride || process.env.MISTRAL_MODEL || "mistral-small-latest";
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      response = await fetch("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(35_000),
        body: JSON.stringify({
          model,
          temperature,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
      });
    } catch {
      return null;
    }
    if (response.status === 429) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1) * (attempt + 1)));
      continue;
    }
    break;
  }
  if (!response || !response.ok) return null;
  // Soft pace between successful calls to avoid bursting the free/small tier.
  await new Promise((r) => setTimeout(r, 800));
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { total_tokens?: number };
  };
  if (data.usage?.total_tokens) estimatedTokens += data.usage.total_tokens;
  const raw = data.choices?.[0]?.message?.content || "";
  if (!raw.trim()) return null;
  try {
    return { json: JSON.parse(extractJson(raw)), raw };
  } catch {
    return null;
  }
}
