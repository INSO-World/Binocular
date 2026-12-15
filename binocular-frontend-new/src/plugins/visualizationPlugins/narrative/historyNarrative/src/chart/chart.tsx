import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import type { VisualizationPluginProperties } from '../../../../../interfaces/visualizationPluginInterfaces/visualizationPluginProperties.ts';
import { DataState, type NarrativeState, setQuery } from '../reducer';
import type { NarrativeSettings } from '../settings/settings.tsx';
import { authorSelectionOf, type NarrativeFilter, noFilter } from '../utilities/filter.ts';
import { NarrativeTimeline } from './narrativeTimeline.tsx';

const Chart = (props: VisualizationPluginProperties<NarrativeSettings, DataPluginNarrativeSegment>) => {
  /*
   * Creating Dispatch and Root State for interaction with the reducer State
   */
  type RootState = ReturnType<typeof props.store.getState>;
  type AppDispatch = typeof props.store.dispatch;
  const useAppDispatch = () => useDispatch<AppDispatch>();
  const dispatch: AppDispatch = useAppDispatch();

  //Redux Global State
  const segments = useSelector<RootState, NarrativeState['segments']>((state) => state.plugin.segments);
  const dataState = useSelector<RootState, NarrativeState['dataState']>((state) => state.plugin.dataState);
  // Kept here and not in the timeline, which is unmounted while the segments are reloaded
  const [filter, setFilter] = useState<NarrativeFilter>(noFilter);
  // Who caused the events is chosen in Binocular's global author list, so that all visualizations show the same authors
  const authors = useMemo(() => authorSelectionOf(props.authorList), [props.authorList]);

  //Set Global state when parameters or settings change. This will also conclude in a refresh of the data.
  useEffect(() => {
    dispatch(setQuery({ dateRange: props.parameters.parametersDateRange, granularity: props.settings.granularity }));
  }, [dispatch, props.parameters.parametersDateRange, props.settings.granularity]);

  //Trigger Refresh when dataConnection changes
  useEffect(() => {
    dispatch({ type: 'REFRESH' });
  }, [dispatch, props.dataConnection]);

  return (
    <>
      <div className={'w-full h-full flex justify-center items-center'} ref={props.chartContainerRef}>
        {dataState === DataState.EMPTY && <div>NoData</div>}
        {dataState === DataState.FETCHING && (
          <div>
            <span className="loading loading-spinner loading-lg text-accent" />
          </div>
        )}
        {dataState === DataState.FAILED && <div>The narrative could not be loaded from this data connection!</div>}
        {dataState === DataState.COMPLETE &&
          (segments.length > 0 ? (
            <NarrativeTimeline segments={segments} filter={filter} authors={authors} onFilterChange={setFilter} />
          ) : (
            <div>No Data matching the selected Parameters!</div>
          ))}
      </div>
    </>
  );
};

export default Chart;
