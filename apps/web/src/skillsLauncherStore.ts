import { create } from "zustand";

interface SkillsLauncherState {
  readonly open: boolean;
  /** Set when a composer asked for a skill: it is added to that message instead of a side chat. */
  readonly insert: ((text: string) => void) | null;
  readonly setOpen: (open: boolean) => void;
  readonly openForComposer: (insert: (text: string) => void) => void;
  /** How many chat views can show the launcher; entry points hide when none can. */
  readonly hosts: number;
  readonly registerHost: () => () => void;
}

export const useSkillsLauncherStore = create<SkillsLauncherState>((set) => ({
  open: false,
  insert: null,
  setOpen: (open) => set(open ? { open, insert: null } : { open }),
  openForComposer: (insert) => set({ open: true, insert }),
  hosts: 0,
  registerHost: () => {
    set((state) => ({ hosts: state.hosts + 1 }));
    return () => set((state) => ({ hosts: state.hosts - 1, open: state.hosts > 1 && state.open }));
  },
}));
