import { create } from "zustand";

interface SkillsLauncherState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  /** How many chat views can show the launcher; entry points hide when none can. */
  readonly hosts: number;
  readonly registerHost: () => () => void;
}

export const useSkillsLauncherStore = create<SkillsLauncherState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  hosts: 0,
  registerHost: () => {
    set((state) => ({ hosts: state.hosts + 1 }));
    return () => set((state) => ({ hosts: state.hosts - 1, open: state.hosts > 1 && state.open }));
  },
}));
