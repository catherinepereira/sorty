/**
 * BlazePose body landmarks through MediaPipe
 *
 * Runs on the image being viewed and nothing is saved to the dataset
 */

import type { PoseLandmarker } from "@mediapipe/tasks-vision";

// The wasm has to match the installed package, so package.json pins the same version.
// 1.x reports usage metrics to Google with no way to turn it off, 0.10.35 doesn't
const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

// x and y are fractions of the image size and can fall outside 0 to 1 for joints out of frame
export interface PosePoint {
  x: number;
  y: number;
  visibility: number;
}

let landmarker: Promise<PoseLandmarker> | null = null;

function loadLandmarker(): Promise<PoseLandmarker> {
  if (!landmarker) {
    const pending = (async () => {
      const mp = await import("@mediapipe/tasks-vision");
      const fileset = await mp.FilesetResolver.forVisionTasks(WASM_URL);
      return mp.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL },
        runningMode: "IMAGE",
      });
    })();
    landmarker = pending;
    // a failed load shouldn't stick, let the next image retry
    pending.catch(() => (landmarker = null));
  }
  return landmarker;
}

/** The 33 BlazePose landmarks of the most prominent person, null when nobody is found */
export async function detectPose(url: string): Promise<PosePoint[] | null> {
  const blob = await (await fetch(url)).blob();
  const [model, bitmap] = await Promise.all([
    loadLandmarker(),
    createImageBitmap(blob),
  ]);
  try {
    return model.detect(bitmap).landmarks[0] ?? null;
  } finally {
    bitmap.close();
  }
}
