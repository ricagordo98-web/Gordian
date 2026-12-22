import { create } from "zustand";

interface BranchManagerState {
  readonly open: boolean;
  /** "environmentId:projectId" of the project to show first. */
  readonly projectKey: string | null;
  readonly openFor: (projectKey: string | null) => void;
  readonly setOpen: (open: boolean) => void;
}

export const useBranchManagerStore = create<BranchManagerState>((set) => ({
  open: false,
  projectKey: null,
  openFor: (projectKey) => set({ open: true, projectKey }),
  setOpen: (open) => set({ open }),
}));
