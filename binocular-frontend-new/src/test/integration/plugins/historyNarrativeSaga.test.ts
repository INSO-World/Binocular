// I22 — narrative/historyNarrative saga + MockData
//
// Mirrors the issues saga flow (I18) wired to the History Narrative visualization plugin.
// Trigger: setQuery (date range + granularity) or REFRESH, both handled with takeLatest.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';

import MockData from '../../../plugins/dataPlugins/mockData/src/index.ts';
import narrativeReducer, {
  DataState,
  setQuery,
} from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/reducer/index.ts';
import narrativeSaga from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/saga/index.ts';

const DATE_RANGE = { from: '2024-01-01T00:00:00.000Z', to: '2024-12-31T23:59:59.000Z' };

function createTestStore(plugin: MockData) {
  const sagaMiddleware = createSagaMiddleware();
  const store = configureStore({
    reducer: { plugin: narrativeReducer },
    middleware: (gDM) => gDM({ thunk: false, serializableCheck: false }).concat(sagaMiddleware),
  });
  sagaMiddleware.run(narrativeSaga, plugin);
  return store;
}

describe('I22 — historyNarrative saga + MockData', () => {
  let mockData: MockData;

  beforeEach(async () => {
    localStorage.clear();
    mockData = new MockData();
    await mockData.init();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('I22.1 — fresh plugin store has dataState: EMPTY and no segments', () => {
    const store = createTestStore(mockData);
    expect(store.getState().plugin.dataState).toBe(DataState.EMPTY);
    expect(store.getState().plugin.segments).toEqual([]);
  });

  it('I22.2 — setQuery loads the monthly segments and reaches COMPLETE', async () => {
    const store = createTestStore(mockData);
    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'MONTH' }));

    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE), { timeout: 3000 });
    const segments = store.getState().plugin.segments;
    expect(segments.map((s) => s.start)).toEqual(['2024-06-01T00:00:00.000Z', '2024-07-01T00:00:00.000Z', '2024-08-01T00:00:00.000Z']);
    expect(segments.every((s) => s.granularity === 'MONTH')).toBe(true);
  });

  it('I22.3 — changing the granularity reloads the segments by week', async () => {
    const store = createTestStore(mockData);
    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'MONTH' }));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE), { timeout: 3000 });

    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'WEEK' }));

    await vi.waitFor(() => expect(store.getState().plugin.segments).toHaveLength(11), { timeout: 3000 });
    expect(store.getState().plugin.segments.every((s) => s.granularity === 'WEEK')).toBe(true);
  });

  it('I22.4 — REFRESH requests the narrative again with the current query', async () => {
    const getAll = vi.spyOn(mockData.narratives, 'getAll');
    const store = createTestStore(mockData);
    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'WEEK' }));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE), { timeout: 3000 });

    store.dispatch({ type: 'REFRESH' });

    await vi.waitFor(() => expect(getAll).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(getAll).toHaveBeenLastCalledWith(DATE_RANGE.from, DATE_RANGE.to, 'WEEK');
  });

  it('I22.5 — a failing data connection ends in FAILED and a later query recovers', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(mockData.narratives, 'getAll').mockRejectedValueOnce(new Error('backend not reachable'));
    const store = createTestStore(mockData);

    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'MONTH' }));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.FAILED), { timeout: 3000 });
    expect(store.getState().plugin.segments).toEqual([]);

    store.dispatch(setQuery({ dateRange: DATE_RANGE, granularity: 'MONTH' }));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE), { timeout: 3000 });
    expect(store.getState().plugin.segments).toHaveLength(3);
  });
});
