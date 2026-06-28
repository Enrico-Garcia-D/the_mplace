import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";

type Role = "user" | "model";

export type GeminiChatMessage = {
  role: Role;
  parts: { text: string }[];
};

export type GenerateReplyParams = {
  model?: string;
  fallbackModels?: string[];
  prompt: string;
  chatHistory?: GeminiChatMessage[];
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
  imageBase64?: string;
  mimeType?: string;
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

type GeminiAssistResponse = {
  text: string;
};

const geminiAssist = httpsCallable<GeminiAssistRequest, GeminiAssistResponse>(
  functions,
  "geminiAssist",
);

export async function generateGeminiReply({
  model,
  fallbackModels,
  prompt,
  chatHistory = [],
  systemInstruction,
  temperature,
  maxOutputTokens,
  responseMimeType,
  responseSchema,
  imageBase64,
  mimeType,
}: GenerateReplyParams): Promise<string> {
  const result = await geminiAssist({
    mode: imageBase64 ? "visual-search" : "text",
    model,
    fallbackModels,
    prompt,
    chatHistory,
    systemInstruction,
    temperature,
    maxOutputTokens,
    responseMimeType,
    responseSchema,
    imageBase64,
    mimeType,
  });

  return String(result.data?.text ?? "").trim();
}
