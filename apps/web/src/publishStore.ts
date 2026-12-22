import { create } from "zustand";

interface PublishState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  /** Chat views showing a thread whose project can be published; the button hides when none. */
  readonly hosts: number;
  readonly registerHost: () => () => void;
}

export const usePublishStore = create<PublishState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  hosts: 0,
  registerHost: () => {
    set((state) => ({ hosts: state.hosts + 1 }));
    return () => set((state) => ({ hosts: state.hosts - 1, open: state.hosts > 1 && state.open }));
  },
}));
