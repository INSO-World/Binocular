import { put, takeLatest, call, select } from 'redux-saga/effects';
import { DataState, type NarrativeState, setDataState, setQuery, setSegments } from '../reducer';
import type { DataPlugin } from '../../../../../interfaces/dataPlugin.ts';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export default function* (dataConnection: DataPlugin) {
  // takeLatest: a refresh and a changed query often arrive together, only the newest answer may reach the state
  yield takeLatest(['REFRESH', setQuery.type], () => fetchNarrative(dataConnection));
}

function* fetchNarrative(dataConnection: DataPlugin) {
  yield put(setDataState(DataState.FETCHING));
  const state: { plugin: NarrativeState } = yield select();
  const { dateRange, granularity } = state.plugin.query;
  try {
    const segments: DataPluginNarrativeSegment[] = yield call(() =>
      dataConnection.narratives.getAll(dateRange.from, dateRange.to, granularity),
    );
    yield put(setSegments(segments));
    yield put(setDataState(DataState.COMPLETE));
  } catch (error) {
    // without the catch a failed request would end the saga and no later refresh could recover
    console.error('Could not load the narrative', error);
    yield put(setSegments([]));
    yield put(setDataState(DataState.FAILED));
  }
}
