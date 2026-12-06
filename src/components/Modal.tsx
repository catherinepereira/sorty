import { useEffect, type ReactNode } from "react";
import { btn, btnDangerSolid, btnPrimary } from "../ui";

/** The standard dialog footer: Cancel next to the action, styled like the page buttons */
export function ModalActions({
  cancelLabel = "Cancel",
  actionLabel,
  onCancel,
  onAction,
  disabled = false,
  danger = false,
}: {
  cancelLabel?: string;
  actionLabel: ReactNode;
  onCancel: () => void;
  onAction: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button className={btn} onClick={onCancel}>
        {cancelLabel}
      </button>
      <button
        className={danger ? btnDangerSolid : btnPrimary}
        disabled={disabled}
        onClick={onAction}
      >
        {actionLabel}
      </button>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  children,
  width = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`relative w-full ${width} border-border bg-card max-h-[90vh] overflow-y-auto rounded-lg border p-6 shadow-lg`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
