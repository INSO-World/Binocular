import { describe, it, expect, vi, afterEach } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import createSagaMiddleware from 'redux-saga';
import type { DataPlugin } from '../../../../../../plugins/interfaces/dataPlugin';
import type { CommitWithFileChanges } from '../../../../../../plugins/interfaces/dataPluginInterfaces/dataPluginCommits';
import reducer, { DataState, setDateRange } from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/reducer';
import saga from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/saga';

type LoadCommits = DataPlugin['commits']['getCommitDataWithFilesAndOwnership'];

const DATE_RANGE = { from: '2020-01-01T00:00:00.000Z', to: '2020-12-31T00:00:00.000Z' };

function commit(sha: string, date: string): CommitWithFileChanges {
  return { sha, date, files: { data: [] } };
}

function createTestStore(loadCommits: LoadCommits) {
  const sagaMiddleware = createSagaMiddleware();
  const store = configureStore({
    reducer: { plugin: reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(sagaMiddleware),
  });
  sagaMiddleware.run(saga, { commits: { getCommitDataWithFilesAndOwnership: loadCommits } } as unknown as DataPlugin);
  return store;
}

describe('file tree evolution saga', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads the commits of the date range and sorts them from oldest to newest', async () => {
    const newestFirst = [commit('c', '2020-03-01'), commit('b', '2020-02-01'), commit('a', '2020-01-01')];
    const loadCommits = vi.fn<LoadCommits>().mockResolvedValue(newestFirst);
    const store = createTestStore(loadCommits);
    expect(store.getState().plugin.dataState).toBe(DataState.EMPTY);

    store.dispatch(setDateRange(DATE_RANGE));
    expect(store.getState().plugin.dataState).toBe(DataState.FETCHING);
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE));

    expect(loadCommits).toHaveBeenCalledExactlyOnceWith(DATE_RANGE.from, DATE_RANGE.to);
    expect(store.getState().plugin.commits.map((c) => c.sha)).toEqual(['a', 'b', 'c']);
  });

  it('loads the commits again on REFRESH', async () => {
    const loadCommits = vi.fn<LoadCommits>().mockResolvedValue([commit('a', '2020-01-01')]);
    const store = createTestStore(loadCommits);

    store.dispatch({ type: 'REFRESH' });
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE));

    expect(store.getState().plugin.commits).toHaveLength(1);
  });

  it('ignores the result of an older request', async () => {
    let finishFirst: (commits: CommitWithFileChanges[]) => void = () => {};
    const loadCommits = vi
      .fn<LoadCommits>()
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce([commit('second', '2020-01-01')]);
    const store = createTestStore(loadCommits);

    store.dispatch(setDateRange(DATE_RANGE));
    store.dispatch(setDateRange(DATE_RANGE));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE));
    finishFirst([commit('first', '2020-01-01')]);
    await new Promise((resolve) => setTimeout(resolve));

    expect(store.getState().plugin.commits.map((c) => c.sha)).toEqual(['second']);
  });

  it('shows no data if loading fails, and can load again afterwards', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const loadCommits = vi
      .fn<LoadCommits>()
      .mockRejectedValueOnce(new Error('no connection'))
      .mockResolvedValueOnce([commit('a', '2020-01-01')]);
    const store = createTestStore(loadCommits);

    store.dispatch(setDateRange(DATE_RANGE));
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(store.getState().plugin).toMatchObject({ commits: [], dataState: DataState.EMPTY });

    store.dispatch(setDateRange(DATE_RANGE));
    await vi.waitFor(() => expect(store.getState().plugin.dataState).toBe(DataState.COMPLETE));
  });
});
