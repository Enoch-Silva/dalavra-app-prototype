"use client";

import type { ReactNode } from "react";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
};

export function ConfirmDialog({ open, onClose, onConfirm, title, children, confirmLabel, cancelLabel = "Voltar", danger, loading }: Props) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <div className="flex flex-col gap-2 lg:flex-row-reverse">
          <Button variant={danger ? "danger" : "primary"} size="lg" block onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
          <Button variant="soft" size="lg" block onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
        </div>
      }
    >
      {children && <div className="text-[13px] leading-5 text-ink2">{children}</div>}
    </BottomSheet>
  );
}
