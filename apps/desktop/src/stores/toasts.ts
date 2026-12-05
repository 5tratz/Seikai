import { create } from "zustand";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  /** True while the exit animation plays; the element removes itself after it. */
  leaving: boolean;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, "id" | "leaving">) => void;
  beginDismiss: (id: number) => void;
  remove: (id: number) => void;
}

let nextId = 1;

/** How long a toast stays before it starts leaving. */
const VISIBLE_MS = 4200;
/** Matches the exit animation in globals.css. */
const EXIT_MS = 190;

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = nextId++;

    set((state) => ({
      // Keep the stack short; older toasts fall off rather than filling the screen.
      toasts: [...state.toasts.slice(-3), { ...toast, id, leaving: false }],
    }));

    window.setTimeout(() => {
      get().beginDismiss(id);
    }, VISIBLE_MS);
  },
  beginDismiss: (id) => {
    const toast = get().toasts.find((entry) => entry.id === id);
    if (!toast || toast.leaving) {
      return;
    }

    set((state) => ({
      toasts: state.toasts.map((entry) =>
        entry.id === id ? { ...entry, leaving: true } : entry,
      ),
    }));

    window.setTimeout(() => {
      get().remove(id);
    }, EXIT_MS);
  },
  remove: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

/** Convenience for non-React call sites. */
export function pushToast(toast: Omit<Toast, "id" | "leaving">): void {
  useToastStore.getState().push(toast);
}
