/**
 * The workspace: named datasets under datasets/ in OPFS, plus folders opened from the
 * computer and mounted there (folders.ts)
 * Deleting a stored dataset is permanent. Removing an opened folder only forgets it
 */

import {
  basename,
  copyDir,
  join,
  listDir,
  mount,
  mountedAt,
  mountedPaths,
  remove,
  unmount,
} from "./fs";
import { forgetFolder, saveFolder } from "./folders";
import { refreshManifest } from "./summary";
import { FALLBACK_SLUG, slugify } from "./ids";
import { fileUrl } from "./media";
import { badRequest, notFound } from "./errors";
import {
  DATASETS_DIR,
  datasetRoot,
  hasManifest,
  isBinned,
  loadDataset,
  newDataset,
  saveDataset,
  filesOnDisk,
} from "./store";
import type { DatasetSummary } from "../types";

/** Whether the browser still lets Sorty use an opened folder, null for stored datasets */
export async function folderAccess(
  name: string,
): Promise<{ folder: string; granted: boolean } | null> {
  const handle = await mountedAt(datasetRoot(name));
  if (!handle) return null;
  const state = await handle.queryPermission({ mode: "readwrite" });
  return { folder: handle.name, granted: state === "granted" };
}

/** Ask for access to an opened folder again. Needs a click to be in progress */
export async function requestFolderAccess(name: string): Promise<boolean> {
  const handle = await mountedAt(datasetRoot(name));
  if (!handle) return true;
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}

export async function listDatasets(): Promise<DatasetSummary[]> {
  const out: DatasetSummary[] = [];
  const stored = (await listDir(DATASETS_DIR))
    .filter((e) => e.kind === "directory")
    .map((e) => join(DATASETS_DIR, e.name));
  const opened = await mountedPaths();
  for (const root of [...new Set([...stored, ...opened])].sort()) {
    const name = basename(root);
    const access = await folderAccess(name);
    if (access && !access.granted) {
      out.push({
        name,
        total: 0,
        valid: 0,
        pending: 0,
        subjects: 0,
        thumbnail: "",
        folder: access.folder,
        needs_access: true,
      });
      continue;
    }
    if (!(await hasManifest(root))) continue;
    const ds = await loadDataset(root);
    const files = await filesOnDisk(root);
    const cover = ds.items.find((i) => !isBinned(i) && files.has(i.local_path));
    const count = (s: string) =>
      ds.items.filter((i) => i.review_status === s).length;
    out.push({
      name,
      total: ds.items.length,
      valid: count("valid"),
      pending: count("pending"),
      subjects: ds.subjects.length,
      thumbnail: cover ? await fileUrl(join(root, cover.local_path)) : "",
      folder: access?.folder ?? null,
      needs_access: false,
    });
  }
  return out;
}

function checkName(name: string): string {
  const slug = slugify(name);
  // a name with no slug-able characters falls back to the placeholder, refuse it
  // unless "unlabeled" is what was typed
  if (slug === FALLBACK_SLUG && name.trim().toLowerCase() !== FALLBACK_SLUG) {
    throw badRequest("Dataset name has no usable characters.");
  }
  return slug;
}

export async function createDataset(
  name: string,
  prompt = "",
): Promise<string> {
  const slug = checkName(name);
  const root = datasetRoot(slug);
  if (await hasManifest(root)) {
    throw badRequest(`A dataset named '${slug}' already exists.`);
  }
  await saveDataset(newDataset(slug, prompt), root);
  return slug;
}

export async function freeName(base: string): Promise<string> {
  const slug = slugify(base);
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? slug : `${slug}-${n}`;
    const root = datasetRoot(candidate);
    if (!(await hasManifest(root)) && !(await mountedAt(root)))
      return candidate;
  }
}

/**
 * Open a folder as a dataset named after it. A folder with a Sorty manifest keeps it,
 * otherwise each subfolder becomes a class. Sorty writes its manifest, history and
 * caches into the folder's .sorty directory
 */
export async function openFolder(
  handle: FileSystemDirectoryHandle,
): Promise<string> {
  const slug = await freeName(handle.name);
  const root = datasetRoot(slug);
  await mount(root, handle);
  try {
    const ds = (await hasManifest(root))
      ? await loadDataset(root)
      : newDataset(slug, "");
    ds.dataset_id = slug;
    await refreshManifest(ds, root);
    await saveDataset(ds, root);
    await saveFolder(slug, handle);
  } catch (e) {
    await unmount(root);
    throw e;
  }
  return slug;
}

export async function renameDataset(
  oldName: string,
  newName: string,
): Promise<string> {
  const oldRoot = datasetRoot(oldName);
  if (!(await hasManifest(oldRoot)))
    throw badRequest(`No dataset named '${oldName}'.`);
  const slug = checkName(newName);
  if (slug === slugify(oldName)) return slug;
  const newRoot = datasetRoot(slug);
  if ((await hasManifest(newRoot)) || (await mountedAt(newRoot))) {
    throw badRequest(`A dataset named '${slug}' already exists.`);
  }
  // an opened folder keeps its place on disk, only the name Sorty shows changes
  const handle = await mountedAt(oldRoot);
  if (handle) {
    await unmount(oldRoot);
    await mount(newRoot, handle);
    await forgetFolder(slugify(oldName));
    await saveFolder(slug, handle);
    const ds = await loadDataset(newRoot);
    ds.dataset_id = slug;
    await saveDataset(ds, newRoot);
    return slug;
  }
  await copyDir(oldRoot, newRoot);
  const ds = await loadDataset(newRoot);
  ds.dataset_id = slug;
  await saveDataset(ds, newRoot);
  await remove(oldRoot);
  return slug;
}

export async function deleteDataset(name: string): Promise<void> {
  const root = datasetRoot(name);
  if (await mountedAt(root)) {
    await unmount(root);
    await forgetFolder(slugify(name));
    return;
  }
  if (!(await hasManifest(root))) throw notFound(`No dataset named '${name}'.`);
  await remove(root);
}
