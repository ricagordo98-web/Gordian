import { create } from "zustand";

interface CloseThreadState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
}

export const useCloseThreadStore = create<CloseThreadState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
