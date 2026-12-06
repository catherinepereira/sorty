import { Modal, ModalActions } from "./Modal";

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  onResolve,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onResolve: (ok: boolean) => void;
}) {
  return (
    <Modal open={open} onClose={() => onResolve(false)} width="max-w-md">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-muted mt-2">{message}</p>
      <ModalActions
        actionLabel={confirmLabel}
        danger={danger}
        onCancel={() => onResolve(false)}
        onAction={() => onResolve(true)}
      />
    </Modal>
  );
}
