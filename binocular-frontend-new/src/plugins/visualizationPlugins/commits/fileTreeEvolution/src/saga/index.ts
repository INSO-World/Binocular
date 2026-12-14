import { call, put, select, takeLatest } from 'redux-saga/effects';
import type { DataPlugin } from '../../../../../interfaces/dataPlugin.ts';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';
import { DataState, setCommits, setDataState, setDateRange, type FileTreeEvolutionState } from '../reducer';

export default function* (dataConnection: DataPlugin) {
  // The dashboard dispatches REFRESH, the chart sets the date range. If a new request comes in while one is running, only the new one counts.
  yield takeLatest(['REFRESH', setDateRange.type], () => fetchFileTreeEvolutionData(dataConnection));
}

function* fetchFileTreeEvolutionData(dataConnection: DataPlugin) {
  yield put(setDataState(DataState.FETCHING));
  try {
    const state: { plugin: FileTreeEvolutionState } = yield select();
    const commits: CommitWithFileChanges[] = yield call(
      [dataConnection.commits, dataConnection.commits.getCommitDataWithFilesAndOwnership],
      state.plugin.dateRange.from,
      state.plugin.dateRange.to,
    );
    // The file trees are built commit by commit, so the oldest commit has to come first.
    const oldestFirst = [...commits].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    yield put(setCommits(oldestFirst));
    yield put(setDataState(DataState.COMPLETE));
  } catch (error) {
    console.error('Error while loading the commits for File Tree Evolution:', error);
    yield put(setCommits([]));
    yield put(setDataState(DataState.EMPTY));
  }
}
