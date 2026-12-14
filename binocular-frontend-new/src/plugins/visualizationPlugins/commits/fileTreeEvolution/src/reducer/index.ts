import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';

export enum DataState {
  EMPTY,
  FETCHING,
  COMPLETE,
}

interface DateRange {
  from: string;
  to: string;
}

export interface FileTreeEvolutionState {
  // The file trees are built from the commits outside the store. They are too large for it.
  commits: CommitWithFileChanges[];
  dateRange: DateRange;
  dataState: DataState;
}

const initialState: FileTreeEvolutionState = {
  commits: [],
  dateRange: { from: new Date().toISOString(), to: new Date().toISOString() },
  dataState: DataState.EMPTY,
};

export const fileTreeEvolutionSlice = createSlice({
  name: 'fileTreeEvolution',
  initialState,
  reducers: {
    setCommits: (state, action: PayloadAction<CommitWithFileChanges[]>) => {
      state.commits = action.payload;
    },
    setDateRange: (state, action: PayloadAction<DateRange>) => {
      state.dateRange = action.payload;
    },
    setDataState: (state, action: PayloadAction<DataState>) => {
      state.dataState = action.payload;
    },
  },
});

export const { setCommits, setDateRange, setDataState } = fileTreeEvolutionSlice.actions;
export default fileTreeEvolutionSlice.reducer;
