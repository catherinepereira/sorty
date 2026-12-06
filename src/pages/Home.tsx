import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api";
import type { DatasetSummary } from "../types";
import { AppBar, ToolGroup, Toolbar } from "../components/AppBar";
import { PinnedTop } from "../components/PinnedTop";
import { TrashIcon } from "../components/icons";
import { NewDatasetDialog } from "../components/NewDatasetDialog";
import { useConfirm } from "../hooks/useConfirm";
import { btn, btnPrimary } from "../ui";

const TH = "px-3 py-2.5 font-medium";
const TD = "px-3 py-2";

export function Home() {
  const nav = useNavigate();
  const [datasets, setDatasets] = useState<DatasetSummary[] | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const { ask, element } = useConfirm();

  const refresh = () =>
    api
      .listDatasets()
      .then(setDatasets)
      .catch(() => setDatasets([]));

  useEffect(() => {
    refresh();
  }, []);

  // reconcile every dataset's manifest with its stored files, then re-list
  const syncAll = async () => {
    setSyncing(true);
    try {
      const current = await api.listDatasets();
      await Promise.all(
        current.map((d) => api.refresh(d.name).catch(() => {})),
      );
      await refresh();
    } finally {
      setSyncing(false);
    }
  };

  const runImport = async (
    fn: () => Promise<{ name: string }>,
    failure = "Could not import that zip",
  ) => {
    setImporting(true);
    setError("");
    try {
      const { name } = await fn();
      nav(`/d/${name}`);
    } catch (e) {
      console.error(e);
      setError(
        e instanceof ApiError || e instanceof Error ? e.message : failure,
      );
    } finally {
      setImporting(false);
    }
  };
  const importZip = (file: File) => runImport(() => api.importZip(file));

  const openFolder = async () => {
    let handle: FileSystemDirectoryHandle;
    try {
      handle = await window.showDirectoryPicker!({
        id: "sorty",
        mode: "readwrite",
      });
    } catch {
      return; // the picker was closed
    }
    runImport(() => api.openFolder(handle), "Could not open that folder");
  };

  const folderButton = api.folderSupport() && (
    <button
      className={btn}
      onClick={openFolder}
      disabled={importing}
      title="Use a folder on this computer as a dataset, with one subfolder per class. Sorty reads and writes it in place"
    >
      Open folder…
    </button>
  );

  const openRow = async (d: DatasetSummary) => {
    if (d.needs_access && !(await api.requestFolderAccess(d.name))) return;
    nav(`/d/${d.name}`);
  };

  const importButton = (
    <label
      className={`${btn} cursor-pointer ${importing ? "pointer-events-none opacity-50" : ""}`}
      title="A Sorty export, or a zip with one folder per class"
    >
      {importing ? "Importing" : "Import zip file"}
      <input
        type="file"
        accept=".zip,application/zip"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) importZip(file);
        }}
      />
    </label>
  );

  const remove = async ({ name, folder }: DatasetSummary) => {
    const ok = await ask(
      folder
        ? {
            title: "Remove dataset",
            message: `Remove "${name}" from Sorty? The folder ${folder} and its images stay on your computer.`,
            confirmLabel: "Remove",
          }
        : {
            title: "Delete dataset",
            message: `Delete "${name}" and all its images? This can't be undone.`,
            confirmLabel: "Delete dataset",
            danger: true,
          },
    );
    if (!ok) return;
    await api.deleteDataset(name);
    refresh();
  };

  return (
    <>
      <PinnedTop>
        <AppBar />
        <div className="mx-auto max-w-[1600px] px-6 pt-5 pb-3.5">
          <Toolbar>
            <ToolGroup label="Datasets">
              <button
                className={btnPrimary}
                onClick={() => setDialogOpen(true)}
              >
                Create new dataset
              </button>
              {importButton}
              {folderButton}
              <button className={btn} onClick={syncAll} disabled={syncing}>
                {syncing
                  ? "Syncing"
                  : datasets?.some((d) => d.folder)
                    ? "Sync with browser storage and folders"
                    : "Sync with browser storage"}
              </button>
            </ToolGroup>
          </Toolbar>
        </div>
      </PinnedTop>

      <main className="mx-auto flex max-w-[1600px] flex-col gap-3.5 px-6 pb-5">
        {error && (
          <p className="border-bad-line bg-bad/10 text-bad rounded-lg border px-3 py-2">
            {error}
          </p>
        )}
        {datasets === null ? (
          <p className="text-muted py-16 text-center">Loading datasets</p>
        ) : datasets.length === 0 ? (
          <div className="border-border bg-card flex flex-col items-center gap-3 rounded-lg border px-6 py-16 text-center">
            <p className="text-muted">
              No datasets yet. Datasets are stored in this browser
              {api.folderSupport()
                ? ", or opened from a folder on your computer"
                : ""}
              .
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                className={btn}
                onClick={() => runImport(api.loadDemo)}
                disabled={importing}
              >
                Load the PNW birds demo
              </button>
              {importButton}
              {folderButton}
              <button
                className={btnPrimary}
                onClick={() => setDialogOpen(true)}
              >
                Create new dataset
              </button>
            </div>
          </div>
        ) : (
          <div className="border-border bg-card relative overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[720px] border-collapse">
              <thead>
                <tr className="bg-bg text-muted text-left text-xs">
                  <th scope="col" className="w-20 py-2.5 pl-3">
                    <span className="sr-only">Cover</span>
                  </th>
                  <th scope="col" className={TH}>
                    Name
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Images
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Classes
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Unreviewed
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Reviewed
                  </th>
                  <th scope="col" className={TH}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(datasets ?? []).map((d) => (
                  <tr
                    key={d.name}
                    onClick={() => openRow(d)}
                    className="border-subtle hover:bg-subtle cursor-pointer border-t"
                  >
                    <td className="py-2 pl-3">
                      <Link to={`/d/${d.name}`} aria-label={`Open ${d.name}`}>
                        {d.thumbnail ? (
                          <img
                            src={d.thumbnail}
                            alt=""
                            className="h-12 w-16 rounded object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="bg-subtle h-12 w-16 rounded" />
                        )}
                      </Link>
                    </td>
                    <td className={TD}>
                      <Link
                        to={`/d/${d.name}`}
                        className="font-semibold hover:underline"
                      >
                        {d.name}
                      </Link>
                      {d.folder && (
                        <div className="text-muted text-xs">
                          {d.needs_access
                            ? `Folder ${d.folder}, click to allow access again`
                            : `Folder ${d.folder}`}
                        </div>
                      )}
                    </td>
                    <td className={`${TD} text-right font-mono`}>{d.total}</td>
                    <td className={`${TD} text-right font-mono`}>
                      {d.subjects}
                    </td>
                    <td className={`${TD} text-right font-mono`}>
                      {d.pending}
                    </td>
                    <td className={`${TD} text-right font-mono`}>{d.valid}</td>
                    <td className={`${TD} text-right`}>
                      <div className="flex justify-end gap-2">
                        <button
                          className="border-bad-line bg-card text-bad hover:bg-bad/10 flex h-8 w-8 items-center justify-center rounded-md border"
                          onClick={(e) => {
                            e.stopPropagation();
                            remove(d);
                          }}
                          title={
                            d.folder ? "Remove from Sorty" : "Delete dataset"
                          }
                          aria-label={`Delete ${d.name}`}
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      <NewDatasetDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onDone={(name) => {
          setDialogOpen(false);
          nav(`/d/${name}`);
        }}
      />
      {element}
    </>
  );
}
