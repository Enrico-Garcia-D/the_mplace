/**
 * matchFaces.ts
 * Firebase Cloud Function — face descriptor extraction + comparison.
 *
 * Deploy path: functions/src/matchFaces.ts
 *
 * Setup (once):
 *   cd functions
 *   npm install @vladmandic/face-api canvas @tensorflow/tfjs-node
 *
 * Deploy:
 *   firebase deploy --only functions:matchFaces
 */

import * as functions from "firebase-functions";
import { onCall } from "firebase-functions/v2/https";
import * as path from "path";
import * as os from "os";
import * as fs from "fs";
import fetch from "node-fetch";

// face-api needs a canvas implementation in Node
const canvas = require("canvas");
const faceapi = require("@vladmandic/face-api/dist/face-api.node.js");

// ─── Model loader ────────────────────────────────────────────────────────────
let modelsLoaded = false;
const MODELS_PATH = path.join(__dirname, "../models"); // Models are stored in functions/models/

async function loadModels(): Promise<void> {
  if (modelsLoaded) return;

  functions.logger.info("Loading face-api models...");
  const { Canvas, Image, ImageData } = canvas;
  faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

  try {
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromDisk(MODELS_PATH),
      faceapi.nets.faceLandmark68Net.loadFromDisk(MODELS_PATH),
      faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_PATH),
    ]);
    modelsLoaded = true;
    functions.logger.info("Face-api models loaded successfully.");
  } catch (error) {
    functions.logger.error("Failed to load face-api models:", error);
    throw new Error("Failed to initialize face recognition models.");
  }
}

// ─── Helper: download image from Firebase Storage URL to a temp file ─────────
async function downloadToTemp(url: string, filename: string): Promise<string> {
  const tmpPath = path.join(os.tmpdir(), filename);
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(
          `Failed to fetch image: ${res.status} ${res.statusText}`,
        );
      }

      const buffer = await res.buffer();
      fs.writeFileSync(tmpPath, buffer);
      return tmpPath;
    } catch (error) {
      functions.logger.warn(
        `Attempt ${attempts + 1} to download ${url} failed: ${error}`,
      );
      attempts++;
      if (attempts === maxAttempts) {
        throw new Error(
          `Failed to download image after ${maxAttempts} attempts: ${url}`,
        );
      }
      // Simple backoff for retries
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempts));
    }
  }
  throw new Error("Unexpected error in downloadToTemp logic.");
}

// ─── Helper: decode Base64 image to a temp file ─────────────────────────────
function decodeBase64ToTemp(base64Data: string, filename: string): string {
  const tmpPath = path.join(os.tmpdir(), filename);
  // Remove data URL prefix if present (e.g., "data:image/jpeg;base64,")
  const base64Image = base64Data.replace(/^data:image\/\w+;base64,/, "");
  fs.writeFileSync(tmpPath, base64Image, { encoding: "base64" });
  return tmpPath;
}

// ─── Helper: get 128-d face descriptor from an image path ────────────────────
async function getDescriptor(imagePath: string): Promise<number[] | null> {
  try {
    const img = await canvas.loadImage(imagePath);
    const detection = await faceapi
      .detectSingleFace(img)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) return null;
    return Array.from(detection.descriptor as Float32Array);
  } catch (error) {
    functions.logger.error(`Error getting descriptor for ${imagePath}:`, error);
    return null;
  }
}

// ─── Cloud Function ───────────────────────────────────────────────────────────
export const matchFaces = onCall(
  {
    timeoutSeconds: 60,
    memory: "1GiB",
  },
  async (
      // v2 onCall typings differ by firebase-functions version.
      // Keep these params untyped to avoid mismatched CallableContext exports.
      request,
      context,
    ) => {
      console.time("matchFaces execution");

      // v2 callable handler typings may not expose `auth` on the context type.
      // Force-assert context to avoid TS 18048/2339.
      const _context = context as any;
      const auth = _context?.auth as undefined | { uid: string };



      if (!auth) {
        throw new functions.https.HttpsError(
          "unauthenticated",
          "You must be signed in to call this function.",
        );
      }

      const { idFaceUrl, selfieBase64 } = request.data;

      if (!idFaceUrl || !selfieBase64) {
        throw new functions.https.HttpsError(
          "invalid-argument",
          "idFaceUrl and selfieBase64 are required.",
        );
      }

      const tempFiles: string[] = [];

      try {
        await loadModels();

        // Download ID image to /tmp
        functions.logger.info("Downloading ID image to temp file...");
        const idPath = await downloadToTemp(
          idFaceUrl,
          `id_${auth.uid}_${Date.now()}.jpg`,
        );
        tempFiles.push(idPath);
        functions.logger.info("ID image downloaded.");

        // Decode selfie Base64 to /tmp
        functions.logger.info("Decoding selfie Base64 to temp file...");
        const selfiePath = decodeBase64ToTemp(
          selfieBase64,
          `selfie_${auth.uid}_${Date.now()}.jpg`,
        );
        tempFiles.push(selfiePath);
        functions.logger.info("Selfie decoded.");

        // Extract descriptors
        functions.logger.info("Extracting face descriptors...");
        const [idDescriptor, selfieDescriptor] = await Promise.all([
          getDescriptor(idPath),
          getDescriptor(selfiePath),
        ]);
        functions.logger.info("Face descriptors extracted.");

        if (!idDescriptor) {
          return { matched: false, distance: null, error: "no_face_in_id" };
        }
        if (!selfieDescriptor) {
          return { matched: false, distance: null, error: "no_face_in_selfie" };
        }

        const distance = faceapi.euclideanDistance(
          idDescriptor,
          selfieDescriptor,
        );
        const THRESHOLD = 0.5;

        functions.logger.info(
          `Face match distance: ${distance.toFixed(4)}, Threshold: ${THRESHOLD}`,
        );

        return {
          matched: distance <= THRESHOLD,
          distance: parseFloat(distance.toFixed(4)),
          error: null,
        };
      } catch (err: any) {
        functions.logger.error("matchFaces execution failed:", err);
        throw new functions.https.HttpsError(
          "internal",
          err.message || "An unknown error occurred during face matching.",
          process.env.NODE_ENV !== "production"
            ? { originalError: err.message, stack: err.stack }
            : undefined,
        );
      } finally {
        functions.logger.info("Cleaning up temporary files...");
        tempFiles.forEach((p) => {
          try {
            if (fs.existsSync(p)) {
              fs.unlinkSync(p);
              functions.logger.debug(`Deleted temp file: ${p}`);
            }
          } catch (e) {
            functions.logger.warn(`Failed to delete temp file ${p}: ${e}`);
          }
        });
        console.timeEnd("matchFaces execution");
      }
    },
  );