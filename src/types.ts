export type Status = "pending" | "valid" | "invalid";

// one detection box in COCO pixel coordinates (top-left corner plus extents), with its class slug
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface Item {
  id: string;
  // class slug (e.g. "boat-pose"), prettified for display via prettyClass
  label: string;
  status: Status;
  url: string;
  binned: boolean;
  source: string;
  source_url: string;
  title: string;
  local_path: string;
  directory: string;
  filename: string;
  // the model's class for this image (cross-validation or the label check), null until one has run
  predicted: string | null;
  // the model's probability for predicted, null when unknown (a desktop prediction)
  predicted_score: number | null;
  // a sentence about the image, empty until one is typed or generated
  description: string;
  // which split the image sits in ("train" | "test" | "valid"), null for flat class folders
  split: string | null;
  // detection boxes in COCO pixel coordinates, empty for images with none
  boxes: Box[];
}

export interface DatasetSummary {
  name: string;
  total: number;
  valid: number;
  pending: number;
  subjects: number;
  thumbnail: string;
  // the folder's name when the dataset was opened from the computer
  folder: string | null;
  // the user must allow the folder again before Sorty can read it
  needs_access: boolean;
}

export interface DatasetDetail {
  name: string;
  prompt: string;
  subjects: string[];
  sources: string[];
  stats: { total: number; pending: number; valid: number; invalid: number };
  locks: { splits: boolean; review: boolean };
  folder: string | null;
  items: Item[];
}

// one row of a dataset's change history
export interface HistoryEntry {
  id: string;
  at: number;
  action: string;
  changed: number;
  undone_at: number | null;
}

export type JobState =
  | { id: string; status: "running"; progress: JobProgress }
  | { id: string; status: "done"; progress: JobProgress; result: unknown }
  | { id: string; status: "error"; progress: JobProgress; error: string };

export interface JobProgress {
  total: number;
  done: number;
  message: string;
}

export interface DatasetSummaryStats {
  total: number;
  subjects: number;
  per_class: { name: string; count: number }[];
  per_source: { name: string; count: number }[];
  bytes_total: number;
}
