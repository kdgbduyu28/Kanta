import { create } from 'zustand';

/** Long enough to read: at least 3 s, more for long messages, at most 8 s. */
export const toastMs = (m: string) => Math.min(8000, Math.max(3000, 1200 + m.length * 60));

type ToastState = { message: string | null; id: number; show: (m: string) => void; hide: () => void };

export const useToast = create<ToastState>((set, get) => ({
  message: null,
  id: 0,
  show: (message) => {
    const id = get().id + 1;
    set({ message, id });
    setTimeout(() => {
      if (get().id === id) set({ message: null });
    }, toastMs(message));
  },
  hide: () => set({ message: null }),
}));

export const toast = (m: string) => useToast.getState().show(m);
