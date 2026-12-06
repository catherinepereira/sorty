/**
 * Per-dataset change history, for the History page and Undo
 *
 * Every labeled manifest save records a diff against the manifest on disk: the earlier
 * top-level fields, the earlier copy of each changed or removed item, the ids it added,
 * and the earlier item order. Files an action overwrites or deletes for good (crop,
 * flip, class delete, emptying the bin) are copied aside first with backup().
 * Undo rebuilds the earlier manifest from the diff, moves files back to where the
 * earlier items expect them, and restores the copies
 *
 * Layout: .sorty/history/log.json lists entries newest first, each entry's diff and
 * file copies sit in .sorty/history/<id>/
 */

import {
  copyFile,
  join,
  moveFile,
  readFile,
  readText,
  remove,
  writeFile,
} from "./fs";
import { forget } from "./media";
import { binPath } from "./recyclebin";
import {
  MANIFEST_DIR,
  isBinned,
  now,
  type Dataset,
  type DatasetItem,
} from "./store";

// oldest entries past this are dropped with their file copies
const MAX_ENTRIES = 50;

export interface HistoryEntry {
  id: string;
  at: number;
  action: string;
  // items the change added, removed or edited
  changed: number;
  undone_at: number | null;
}

type DatasetFields = Omit<Dataset, "items">;

interface Diff {
  fields: Partial<DatasetFields>;
  before: DatasetItem[];
  added: string[];
  order: string[];
  // paths relative to the dataset root, copied before the action changed them
  backups: string[];
  // the action wrote the added items' files, so undo deletes them
  created_files: boolean;
}

const dir = (root: string) => join(root, MANIFEST_DIR, "history");
const logPath = (root: string) => join(dir(root), "log.json");
const entryDir = (root: string, id: string) => join(dir(root), id);
const copyPath = (root: string, id: string, rel: string) =>
  join(entryDir(root, id), "files", rel);

async function readLog(root: string): Promise<HistoryEntry[]> {
  const raw = await readText(logPath(root));
  return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
}

function writeLog(root: string, log: HistoryEntry[]) {
  return writeFile(logPath(root), JSON.stringify(log, null, 2));
}

export function listHistory(root: string): Promise<HistoryEntry[]> {
  return readLog(root);
}

// copies taken during the action in progress, keyed by dataset root
const pending = new Map<string, { id: string; paths: Set<string> }>();

const newId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Copy a file aside before the running action overwrites or deletes it */
export async function backup(root: string, path: string): Promise<void> {
  const rel = path.slice(root.length + 1);
  let batch = pending.get(root);
  if (!batch) {
    batch = { id: newId(), paths: new Set() };
    pending.set(root, batch);
  }
  if (batch.paths.has(rel)) return;
  if (await copyFile(path, copyPath(root, batch.id, rel))) batch.paths.add(rel);
}

/** Drop copies from an action that failed before saving */
export async function discardPending(root: string): Promise<void> {
  const batch = pending.get(root);
  if (!batch) return;
  pending.delete(root);
  await remove(entryDir(root, batch.id));
}

const FIELDS: (keyof DatasetFields)[] = [
  "dataset_id",
  "prompt",
  "subjects",
  "sources",
  "lock_splits",
  "lock_review",
];

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Record the change from the manifest on disk (prev) to next. Called by saveDataset
 * just before it writes next, so prev is the state undo returns to
 */
export async function record(
  root: string,
  prev: Dataset,
  next: Dataset,
  action: string,
  createdFiles: boolean,
): Promise<void> {
  const batch = pending.get(root);
  pending.delete(root);

  const fields: Partial<DatasetFields> = {};
  for (const key of FIELDS) {
    if (!same(prev[key], next[key]))
      (fields as Record<string, unknown>)[key] = prev[key];
  }
  const nextById = new Map(next.items.map((i) => [i.item_id, i]));
  const prevIds = new Set(prev.items.map((i) => i.item_id));
  const before = prev.items.filter((i) => {
    const after = nextById.get(i.item_id);
    return !after || !same(i, after);
  });
  const added = next.items
    .filter((i) => !prevIds.has(i.item_id))
    .map((i) => i.item_id);
  const backups = batch ? [...batch.paths] : [];
  if (
    !Object.keys(fields).length &&
    !before.length &&
    !added.length &&
    !backups.length
  ) {
    if (batch) await remove(entryDir(root, batch.id));
    return;
  }

  const id = batch?.id ?? newId();
  const diff: Diff = {
    fields,
    before,
    added,
    order: prev.items.map((i) => i.item_id),
    backups,
    created_files: createdFiles,
  };
  await writeFile(join(entryDir(root, id), "diff.json"), JSON.stringify(diff));

  // crop and flip change pixels without changing the item, the file copy marks them
  const copied = new Set(backups);
  const touched = new Set([...before.map((i) => i.item_id), ...added]);
  for (const item of next.items) {
    if (copied.has(location(root, item).slice(root.length + 1)))
      touched.add(item.item_id);
  }
  const log = await readLog(root);
  log.unshift({
    id,
    at: now(),
    action,
    changed: touched.size,
    undone_at: null,
  });
  for (const old of log.splice(MAX_ENTRIES))
    await remove(entryDir(root, old.id));
  await writeLog(root, log);
}

function location(root: string, item: DatasetItem): string {
  return isBinned(item) ? binPath(root, item) : join(root, item.local_path);
}

/**
 * Undo the newest change that isn't undone yet, returning the dataset to save and the
 * entry's action, or null when there is nothing to undo. The caller holds the lock
 */
export async function undoLatest(
  root: string,
  current: Dataset,
): Promise<{ ds: Dataset; action: string } | null> {
  const log = await readLog(root);
  const entry = log.find((e) => e.undone_at === null);
  if (!entry) return null;
  const raw = await readText(join(entryDir(root, entry.id), "diff.json"));
  if (!raw) return null;
  const diff = JSON.parse(raw) as Diff;

  const added = new Set(diff.added);
  const restored = new Map(diff.before.map((i) => [i.item_id, i]));
  const kept = new Map<string, DatasetItem>();
  for (const item of current.items) {
    if (added.has(item.item_id)) {
      const path = location(root, item);
      forget(path);
      if (diff.created_files) await remove(path);
      continue;
    }
    kept.set(item.item_id, restored.get(item.item_id) ?? item);
    const earlier = restored.get(item.item_id);
    if (earlier && location(root, earlier) !== location(root, item)) {
      forget(location(root, item));
      await moveFile(location(root, item), location(root, earlier));
    }
  }
  for (const item of diff.before) {
    if (!kept.has(item.item_id)) kept.set(item.item_id, item);
  }

  for (const rel of diff.backups) {
    const copy = await readFile(copyPath(root, entry.id, rel));
    if (!copy) continue;
    forget(join(root, rel));
    await writeFile(join(root, rel), copy);
  }
  const ds: Dataset = {
    ...current,
    ...diff.fields,
    items: diff.order
      .map((id) => kept.get(id))
      .filter((i): i is DatasetItem => i !== undefined),
    updated_at: now(),
  };
  entry.undone_at = now();
  await remove(entryDir(root, entry.id));
  await writeLog(root, log);
  return { ds, action: entry.action };
}
