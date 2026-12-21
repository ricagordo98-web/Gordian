import { create } from "zustand";

interface DailyReportState {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
}

export const useDailyReportStore = create<DailyReportState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
