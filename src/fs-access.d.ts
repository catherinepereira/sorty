// File System Access API members TypeScript's DOM lib doesn't ship yet (Chromium only)

type FolderPermission = "granted" | "denied" | "prompt";

interface FileSystemHandle {
  queryPermission(opts?: {
    mode?: "read" | "readwrite";
  }): Promise<FolderPermission>;
  requestPermission(opts?: {
    mode?: "read" | "readwrite";
  }): Promise<FolderPermission>;
}

interface Window {
  showDirectoryPicker?(opts?: {
    id?: string;
    mode?: "read" | "readwrite";
  }): Promise<FileSystemDirectoryHandle>;
}
