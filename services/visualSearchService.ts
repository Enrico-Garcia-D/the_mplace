import { generateGeminiReply } from "./geminiService";

type VisualSearchParams = {
  imageBase64: string;
  mimeType: string;
};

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
}: VisualSearchParams): Promise<string> {
  const prompt =
    "Provide a concise 3 to 5 word search query describing the main object in this image for a product marketplace. " +
    "Return only the search query, with no extra words, punctuation, or explanation.";

  const text = await generateGeminiReply({
    model: "gemini-3.5-flash",
    fallbackModels: ["gemini-2.5-flash", "gemini-2.0-flash"],
    prompt,
    maxOutputTokens: 32,
    temperature: 0.2,
    responseMimeType: "text/plain",
    imageBase64,
    mimeType,
  });

  const normalized = normalizeSearchQuery(String(text ?? ""));
  if (!normalized) {
    throw new Error("Gemini returned an empty visual search query.");
  }

  return normalized;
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
