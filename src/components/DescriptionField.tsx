import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { Item } from "../types";
import { btn } from "../ui";
import { SparklesIcon } from "./icons";

/**
 * An image's description: typed by hand, saved on leaving the field, or written by the
 * captioning model. The dialog keeps this mounted while stepping through images, so a
 * description that finishes late still goes to the image it was started on
 */
export function DescriptionField({
  item,
  datasetName,
  onUpdated,
}: {
  item: Item;
  datasetName: string;
  onUpdated: (item: Item) => void;
}) {
  const [draft, setDraft] = useState(item.description);
  // the image being described now, and what the model is doing
  const [running, setRunning] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => setDraft(item.description), [item.id, item.description]);
  useEffect(() => setError(""), [item.id]);

  const save = async () => {
    if (draft.trim() === item.description) return;
    setError("");
    try {
      onUpdated((await api.setDescription(datasetName, item.id, draft)).item);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Could not save the description",
      );
    }
  };

  const describe = async () => {
    const { id } = item;
    setError("");
    setRunning({ id, message: "Loading the description model" });
    try {
      const { item: updated } = await api.describeItem(
        datasetName,
        id,
        (message) => setRunning({ id, message }),
      );
      onUpdated(updated);
    } catch (e) {
      console.error(e);
      setError(
        e instanceof ApiError ? e.message : "Could not describe the image",
      );
    } finally {
      setRunning(null);
    }
  };

  const describingThis = running?.id === item.id;

  return (
    <div>
      <div className="flex items-center gap-3">
        <label htmlFor="description" className="flex-1 text-sm font-medium">
          Description
        </label>
        {running && (
          <span className="text-muted text-sm">
            {describingThis ? running.message : "Describing another image"}
          </span>
        )}
        <button
          className={btn}
          onClick={describe}
          disabled={running !== null}
          title="Write a description with Florence-2, replacing the current one"
        >
          <SparklesIcon className="h-4 w-4" />
          Describe
        </button>
      </div>
      <textarea
        id="description"
        rows={2}
        className="border-border bg-card focus:border-primary mt-1 w-full rounded-md border px-2 py-1.5 text-sm outline-none disabled:opacity-50"
        placeholder="No description yet"
        value={draft}
        disabled={describingThis}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          // Escape closes the dialog, which would drop the draft without a blur
          if (e.key === "Escape") e.currentTarget.blur();
        }}
      />
      {error && <p className="text-bad mt-1 text-sm">{error}</p>}
    </div>
  );
}
