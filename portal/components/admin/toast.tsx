"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Kind = "success" | "error";
type Notify = (message: string, kind?: Kind) => void;

const ToastContext = createContext<Notify>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: string; message: string; kind: Kind }[]>([]);
  const dismiss = (id: string) => setToasts((list) => list.filter((toast) => toast.id !== id));

  const notify = useCallback<Notify>((message, kind = "success") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((list) => [...list.slice(-2), { id, message, kind }]);
    // Errors stay until dismissed, so they can be read.
    if (kind === "success") setTimeout(() => dismiss(id), 5000);
  }, []);

  return (
    <ToastContext value={notify}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss message">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
