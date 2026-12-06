import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { AppBar, ToolGroup, Toolbar } from "../components/AppBar";
import { PinnedTop } from "../components/PinnedTop";
import { btn, btnPrimary } from "../ui";
import type { HistoryEntry } from "../types";

const TH = "px-3 py-2.5 font-medium";
const TD = "px-3 py-2";

const when = (seconds: number) => new Date(seconds * 1000).toLocaleString();

/** A dataset's change log, newest first, with Undo for the newest change not undone */
export function HistoryPage() {
  const { name = "" } = useParams();
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api.history(name).then(setEntries);
  }, [name]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const next = entries?.find((e) => e.undone_at === null) ?? null;

  const undo = async () => {
    setBusy(true);
    try {
      const { undone } = await api.undo(name);
      setMessage(`Undid: ${undone}`);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not undo");
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <>
      <PinnedTop>
        <AppBar
          crumbs={
            <>
              <Link to={`/d/${name}`} className="font-semibold hover:underline">
                {name}
              </Link>
              <span className="text-muted" aria-hidden="true">
                /
              </span>
              <span className="font-semibold">History</span>
            </>
          }
          meta={
            entries &&
            `${entries.length} change${entries.length === 1 ? "" : "s"}`
          }
        />
        <div className="mx-auto max-w-[1600px] px-6 pt-5 pb-3.5">
          <Toolbar>
            <ToolGroup label="History">
              <button
                className={btnPrimary}
                onClick={undo}
                disabled={busy || !next}
                title={next ? `Undo: ${next.action}` : "Nothing to undo"}
              >
                Undo
              </button>
              <Link to={`/d/${name}`} className={btn}>
                Back to dataset
              </Link>
            </ToolGroup>
          </Toolbar>
        </div>
      </PinnedTop>

      <main className="mx-auto flex max-w-[1600px] flex-col gap-3.5 px-6 pb-5">
        {message && (
          <p className="border-border bg-card rounded-lg border px-3 py-2">
            {message}
          </p>
        )}
        {entries === null ? (
          <p className="text-muted py-16 text-center">Loading history</p>
        ) : entries.length === 0 ? (
          <p className="border-border bg-card text-muted rounded-lg border px-6 py-16 text-center">
            No changes yet. Edits to this dataset show up here, newest first.
          </p>
        ) : (
          <div className="border-border bg-card relative overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="bg-bg text-muted text-left text-xs">
                  <th scope="col" className={`${TH} pl-4`}>
                    When
                  </th>
                  <th scope="col" className={TH}>
                    Change
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Images
                  </th>
                  <th scope="col" className={`${TH} pr-4`}>
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr
                    key={e.id}
                    className={`border-subtle border-t ${e.undone_at ? "text-muted" : ""}`}
                  >
                    <td
                      className={`${TD} pl-4 font-mono text-xs whitespace-nowrap`}
                    >
                      {when(e.at)}
                    </td>
                    <td className={TD}>{e.action}</td>
                    <td className={`${TD} text-right font-mono`}>
                      {e.changed}
                    </td>
                    <td className={`${TD} pr-4 text-sm whitespace-nowrap`}>
                      {e.undone_at
                        ? `Undone ${when(e.undone_at)}`
                        : e === next
                          ? "Next to undo"
                          : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-muted text-xs">
          Undo reverses changes one at a time, newest first. The last 50 changes
          are kept.
        </p>
      </main>
    </>
  );
}
