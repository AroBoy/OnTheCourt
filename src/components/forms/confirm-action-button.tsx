"use client";

import { useState, type ReactNode } from "react";

export function ConfirmActionButton({
  children,
  message,
  className,
  confirmClassName,
  cancelClassName,
  onConfirm
}: {
  children: ReactNode;
  message: string;
  className: string;
  confirmClassName?: string;
  cancelClassName?: string;
  onConfirm?: () => void;
}) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (isConfirming) {
    return (
      <div className="rounded-md border border-amber-300/40 bg-amber-300/10 p-3">
        <p className="text-sm font-bold text-amber-50">{message}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="submit"
            onClick={onConfirm}
            className={
              confirmClassName ??
              "rounded-md bg-amber-300 px-3 py-2 text-sm font-black text-black"
            }
          >
            Tak
          </button>
          <button
            type="button"
            onClick={() => setIsConfirming(false)}
            className={
              cancelClassName ??
              "rounded-md border border-white/15 px-3 py-2 text-sm font-black text-white"
            }
          >
            Nie
          </button>
        </div>
      </div>
    );
  }

  return (
    <button type="button" onClick={() => setIsConfirming(true)} className={className}>
      {children}
    </button>
  );
}
