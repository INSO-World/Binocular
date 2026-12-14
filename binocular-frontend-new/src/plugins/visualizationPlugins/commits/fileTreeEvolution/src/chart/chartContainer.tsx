import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import type { VisualizationPluginProperties } from '../../../../../interfaces/visualizationPluginInterfaces/visualizationPluginProperties.ts';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';
import type { FileTreeEvolutionSettings } from '../settings/settings.tsx';
import { DataState, setDateRange, type FileTreeEvolutionState } from '../reducer';

/**
 * Connects the dashboard with the chart.
 */
function ChartContainer(props: VisualizationPluginProperties<FileTreeEvolutionSettings, CommitWithFileChanges>) {
  const { store } = props;
  const dateRange = props.parameters.parametersDateRange;
  const commits = useSelector((state: { plugin: FileTreeEvolutionState }) => state.plugin.commits);
  const dataState = useSelector((state: { plugin: FileTreeEvolutionState }) => state.plugin.dataState);

  // Setting the date range also makes the saga load the commits.
  useEffect(() => {
    store.dispatch(setDateRange(dateRange));
  }, [dateRange, store]);

  return (
    <div className="w-full h-full flex justify-center items-center" ref={props.chartContainerRef}>
      {dataState === DataState.FETCHING && <span className="loading loading-spinner loading-lg text-primary"></span>}
      {dataState === DataState.EMPTY && <div>No data</div>}
      {/* TODO: show the chart */}
      {dataState === DataState.COMPLETE && <div>{commits.length} commits loaded</div>}
    </div>
  );
}

export default ChartContainer;
