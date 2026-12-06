/**
 * Datasets opened from a folder on the computer, through the File System Access API
 *
 * Each folder's handle is kept in IndexedDB under the dataset's slug. fs.ts routes
 * paths under datasets/<slug> into the handle, so the rest of the app reads and
 * writes the folder as it would browser storage. Chromium only, and the browser
 * asks the user again for access after a restart
 */

const DB_NAME = "sorty";
const STORE = "folders";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const folderSupport = () =>
  typeof window !== "undefined" && "showDirectoryPicker" in window;

/** Every opened folder, keyed by dataset slug */
export async function loadFolders(): Promise<
  Map<string, FileSystemDirectoryHandle>
> {
  if (!folderSupport()) return new Map();
  const db = await open();
  return new Promise((resolve, reject) => {
    const out = new Map<string, FileSystemDirectoryHandle>();
    const req = db.transaction(STORE).objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(out);
      out.set(String(cursor.key), cursor.value as FileSystemDirectoryHandle);
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
  });
}

export function saveFolder(slug: string, handle: FileSystemDirectoryHandle) {
  return run("readwrite", (s) => s.put(handle, slug));
}

export function forgetFolder(slug: string) {
  return run("readwrite", (s) => s.delete(slug));
}
