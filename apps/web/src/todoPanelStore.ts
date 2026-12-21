import { create } from "zustand";

interface TodoPanelState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
}

export const useTodoPanelStore = create<TodoPanelState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
