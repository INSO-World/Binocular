import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { DataPluginNarrativeSegment } from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import type { VisualizationPluginProperties } from '../../../../../interfaces/visualizationPluginInterfaces/visualizationPluginProperties.ts';
import { DataState, type NarrativeState, setQuery } from '../reducer';
import type { NarrativeSettings } from '../settings/settings.tsx';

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
            // Placeholder until the timeline is built: one line per segment
            <ol className={'w-full h-full overflow-y-auto p-2 text-xs'}>
              {segments.map((segment) => (
                <li key={segment.start}>
                  <span className={'font-bold'}>{segment.start.substring(0, 10)}:</span> {segment.summary}
                </li>
              ))}
            </ol>
          ) : (
            <div>No Data matching the selected Parameters!</div>
          ))}
      </div>
    </>
  );
};

export default Chart;
