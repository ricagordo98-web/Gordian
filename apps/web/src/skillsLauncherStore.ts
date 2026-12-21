import { create } from "zustand";

interface SkillsLauncherState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
}

export const useSkillsLauncherStore = create<SkillsLauncherState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
