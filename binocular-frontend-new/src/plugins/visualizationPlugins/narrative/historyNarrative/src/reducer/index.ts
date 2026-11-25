import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  DataPluginNarrativeGranularity,
  DataPluginNarrativeSegment,
} from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export enum DataState {
  EMPTY,
  FETCHING,
  COMPLETE,
  FAILED,
}

interface DateRange {
  from: string;
  to: string;
}

// What the narrative is requested for; changing it reloads the segments.
export interface NarrativeQuery {
  dateRange: DateRange;
  granularity: DataPluginNarrativeGranularity;
}

export interface NarrativeState {
  segments: DataPluginNarrativeSegment[];
  query: NarrativeQuery;
  dataState: DataState;
}

const initialState: NarrativeState = {
  segments: [],
  query: { dateRange: { from: new Date().toISOString(), to: new Date().toISOString() }, granularity: 'MONTH' },
  dataState: DataState.EMPTY,
};

export const narrativeSlice = createSlice({
  name: 'narrative',
  initialState,
  reducers: {
    setSegments: (state, action: PayloadAction<DataPluginNarrativeSegment[]>) => {
      state.segments = action.payload;
    },
    setQuery: (state, action: PayloadAction<NarrativeQuery>) => {
      state.query = action.payload;
    },
    setDataState: (state, action: PayloadAction<DataState>) => {
      state.dataState = action.payload;
    },
  },
});

export const { setSegments, setQuery, setDataState } = narrativeSlice.actions;
export default narrativeSlice.reducer;
