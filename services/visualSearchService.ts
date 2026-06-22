import { getGeminiApiKey } from "./geminiService";

type VisualSearchParams = {
  imageBase64: string;
  mimeType: string;
  apiKey?: string;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiError(status: number) {
  return status === 429 || status === 500 || status === 503;
}

function normalizeSearchQuery(text: string) {
  return text
    .trim()
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "");
}

export async function generateVisualSearchQuery({
  imageBase64,
  mimeType,
  apiKey,
}: VisualSearchParams): Promise<string> {
  const key = apiKey ?? getGeminiApiKey();

  if (!key) {
    throw new Error(
      "Missing Gemini API key. Set EXPO_PUBLIC_GEMINI_API_KEY for dev or use a backend proxy.",
    );
  }

  const prompt =
    "Provide a concise 3 to 5 word search query describing the main object in this image for a product marketplace. " +
    "Return only the search query, with no extra words, punctuation, or explanation.";

  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              data: imageBase64,
              mimeType,
            },
          },
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      topP: 0.9,
      maxOutputTokens: 32,
    },
  };

  const modelsToTry = ["gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(key)}`;

    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = (await res.json()) as any;
        const candidate = data?.candidates?.[0];
        const text = candidate?.content?.parts
          ?.map((part: { text?: string }) => part?.text ?? "")
          .join(" ")
          .trim();
        const normalized = normalizeSearchQuery(String(text ?? ""));

        if (!normalized) {
          throw new Error("Gemini returned an empty visual search query.");
        }

        return normalized;
      }

      const detail = (await res.text().catch(() => "")).trim();
      const message = detail
        ? `Gemini request failed for ${model} (${res.status}): ${detail}`
        : `Gemini request failed for ${model} (${res.status})`;
      lastError = new Error(message);

      if (!isTransientGeminiError(res.status) || attempt === maxAttempts) {
        break;
      }

      await sleep(250 * attempt);
    }
  }

  throw lastError ?? new Error("Gemini request failed.");
}

export function guessImageMimeType(uri: string, fallback = "image/jpeg") {
  const cleanUri = uri.split("?")[0].toLowerCase();

  if (cleanUri.endsWith(".png")) return "image/png";
  if (cleanUri.endsWith(".webp")) return "image/webp";
  if (cleanUri.endsWith(".heic")) return "image/heic";
  if (cleanUri.endsWith(".heif")) return "image/heif";
  if (cleanUri.endsWith(".jpg") || cleanUri.endsWith(".jpeg")) return "image/jpeg";

  return fallback;
}
