/**
 * geminiAssist.ts
 * Firebase Cloud Function for Gemini-backed marketplace assistance.
 *
 * Keep the Gemini API key in server env / secret manager only.
 */

import * as functions from "firebase-functions";
import { onCall } from "firebase-functions/v2/https";

type Role = "user" | "model";

type GeminiChatMessage = {
  role: Role;
  parts: { text: string }[];
};

type GeminiAssistRequest = {
  mode: "text" | "visual-search";
  model?: string;
  fallbackModels?: string[];
  prompt?: string;
  chatHistory?: GeminiChatMessage[];
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
  imageBase64?: string;
  mimeType?: string;
};

function isTransientGeminiError(status: number) {
  return status === 429 || status === 500 || status === 503;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getModelAttempts(model: string, fallbackModels: string[] = []) {
  return [model, ...fallbackModels].filter(Boolean);
}

function defaultModel() {
  return "gemini-3.5-flash";
}

function getGeminiApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_GEMINI_API_KEY;
}

async function callGemini(params: GeminiAssistRequest): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("Missing Gemini API key on the server.");
  }

  const model = params.model ?? defaultModel();
  const modelsToTry = getModelAttempts(model, params.fallbackModels ?? []);
  const maxOutputTokens = params.maxOutputTokens ?? (params.mode === "visual-search" ? 32 : 256);
  const temperature = params.temperature ?? (params.mode === "visual-search" ? 0.2 : 0.7);

  const contents =
    params.mode === "visual-search"
      ? [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  data: params.imageBase64 ?? "",
                  mimeType: params.mimeType ?? "image/jpeg",
                },
              },
              {
                text:
                  params.prompt ??
                  "Provide a concise 3 to 5 word search query describing the main object in this image for a product marketplace. Return only the search query, with no extra words, punctuation, or explanation.",
              },
            ],
          },
        ]
      : [
          ...(params.chatHistory ?? []).map((m) => ({
            role: m.role,
            parts: m.parts,
          })),
          {
            role: "user",
            parts: [{ text: params.prompt ?? "" }],
          },
        ];

  const body = {
    contents,
    ...(params.systemInstruction
      ? {
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
        }
      : {}),
    generationConfig: {
      temperature,
      topP: 0.9,
      maxOutputTokens,
      ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
      ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
    },
  };

  let lastError: Error | null = null;

  for (const currentModel of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      currentModel,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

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
        const parts = candidate?.content?.parts ?? [];
        const replyText = parts
          .map((part: { text?: string }) => part?.text ?? "")
          .join(" ")
          .trim();

        return String(replyText ?? "").trim();
      }

      const text = await res.text().catch(() => "");
      const detail = text.trim();
      const message = detail
        ? `Gemini request failed for ${currentModel} (${res.status}): ${detail}`
        : `Gemini request failed for ${currentModel} (${res.status})`;
      lastError = new Error(message);

      if (!isTransientGeminiError(res.status) || attempt === maxAttempts) {
        break;
      }

      await sleep(250 * attempt);
    }
  }

  throw lastError ?? new Error("Gemini request failed.");
}

export const geminiAssist = onCall(
  {
    timeoutSeconds: 60,
    memory: "512MiB",
  },
  async (request, context) => {
    const _context = context as any;
    const auth = _context?.auth as undefined | { uid: string };

    if (!auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "You must be signed in to use this function.",
      );
    }

    const data = (request.data ?? {}) as GeminiAssistRequest;

    if (!data.mode) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "mode is required.",
      );
    }

    if (data.mode === "text" && !data.prompt) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "prompt is required for text mode.",
      );
    }

    if (data.mode === "visual-search" && (!data.imageBase64 || !data.mimeType)) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "imageBase64 and mimeType are required for visual-search mode.",
      );
    }

    try {
      const text = await callGemini(data);
      return { text };
    } catch (error: any) {
      functions.logger.error("geminiAssist failed:", error);
      throw new functions.https.HttpsError(
        "internal",
        error?.message || "An unknown error occurred while contacting Gemini.",
      );
    }
  },
);

