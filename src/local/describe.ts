/**
 * One-sentence image descriptions from Florence-2, through transformers.js
 *
 * CLIP can't write text, only score it, so this is a separate captioning model.
 * Descriptions are saved on the dataset's items and exported as .txt files
 */

import type * as HF from "@huggingface/transformers";
import { findItem } from "./annotate";
import { badRequest } from "./errors";
import { join, readFile } from "./fs";
import { webGpuSupport } from "./gpu";
import { yieldToUi, type Progress } from "./jobs";
import {
  datasetRoot,
  isBinned,
  loadDataset,
  saveDataset,
  touch,
  withDataset,
} from "./store";

const MODEL_ID = "onnx-community/Florence-2-base";
// the short caption. <DETAILED_CAPTION> made up details and bird species on the demo photos
const TASK = "<CAPTION>";
const MAX_NEW_TOKENS = 64;

interface Captioner {
  RawImage: typeof HF.RawImage;
  processor: HF.Florence2Processor;
  model: HF.PreTrainedModel;
}

let captioner: Promise<Captioner> | null = null;

function loadCaptioner(onMessage: (message: string) => void) {
  if (!captioner) {
    const pending = (async () => {
      const hf = await import("@huggingface/transformers");
      const gpu = await webGpuSupport();
      const [processor, model] = await Promise.all([
        hf.AutoProcessor.from_pretrained(MODEL_ID),
        // about 0.4 s an image with q4 on an RTX 4070, 8 s with q8 on the CPU.
        // The fp16 and q4f16 decoders are invalid graphs that onnxruntime won't load
        hf.Florence2ForConditionalGeneration.from_pretrained(MODEL_ID, {
          device: gpu ? "webgpu" : "wasm",
          dtype: gpu ? "q4" : "q8",
          progress_callback: (info) => {
            if (info.status === "progress_total") {
              onMessage(
                `Downloading the description model, ${Math.round(info.progress)}% (cached after the first time)`,
              );
            }
          },
        }),
      ]);
      return {
        RawImage: hf.RawImage,
        processor: processor as HF.Florence2Processor,
        model,
      };
    })();
    captioner = pending;
    // a failed load shouldn't stick, let the next try load it again
    pending.catch(() => (captioner = null));
  }
  return captioner;
}

async function caption(
  { RawImage, processor, model }: Captioner,
  file: File,
): Promise<string> {
  const image = await RawImage.fromBlob(file);
  const inputs = await processor(image, processor.construct_prompts(TASK));
  const ids = (await model.generate({
    ...inputs,
    max_new_tokens: MAX_NEW_TOKENS,
  })) as HF.Tensor;
  return processor.batch_decode(ids, { skip_special_tokens: true })[0].trim();
}

/** Describe one image without saving */
export async function describeOne(
  name: string,
  id: string,
  onMessage: (message: string) => void,
): Promise<string> {
  const root = datasetRoot(name);
  const item = findItem(await loadDataset(root), id);
  const file = await readFile(join(root, item.local_path));
  if (!file) throw badRequest("The image file is missing.");
  onMessage("Loading the description model");
  const loaded = await loadCaptioner(onMessage);
  onMessage("Describing the image");
  return caption(loaded, file);
}

/** Describe every image that has no description yet, saving them all at the end */
export async function describeMissing(
  name: string,
  p: Progress,
): Promise<{ described: number; failed: number }> {
  const root = datasetRoot(name);
  const todo = (await loadDataset(root)).items.filter(
    (i) => !isBinned(i) && !i.description,
  );
  if (!todo.length) return { described: 0, failed: 0 };

  p.start(todo.length, "Loading the description model");
  const loaded = await loadCaptioner((message) => p.set(message));
  const written = new Map<string, string>();
  let failed = 0;
  for (const item of todo) {
    try {
      const file = await readFile(join(root, item.local_path));
      if (!file) throw new Error("The image file is missing.");
      written.set(item.item_id, await caption(loaded, file));
    } catch (e) {
      console.warn(`Could not describe ${item.local_path}`, e);
      failed += 1;
    }
    p.advance("Describing images");
    await yieldToUi();
  }

  const described = await withDataset(name, async () => {
    const current = await loadDataset(root);
    let count = 0;
    for (const item of current.items) {
      const text = written.get(item.item_id);
      // one typed in while this ran is kept
      if (!text || item.description) continue;
      item.description = text;
      count += 1;
    }
    touch(current);
    await saveDataset(current, root, {
      action: `Described ${count} image${count === 1 ? "" : "s"}`,
    });
    return count;
  });
  return { described, failed };
}
