import { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import type { VisualizationPluginProperties } from '../../../../../interfaces/visualizationPluginInterfaces/visualizationPluginProperties.ts';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';
import type { FileTreeEvolutionSettings } from '../settings/settings.tsx';
import { DataState, setDateRange, type FileTreeEvolutionState } from '../reducer';
import { buildFileTreeHistory } from '../utilities/fileTree.ts';
import FileTreeEvolution from './chart.tsx';

/**
 * Connects the dashboard with the chart.
 */
function ChartContainer(props: VisualizationPluginProperties<FileTreeEvolutionSettings, CommitWithFileChanges>) {
  const { store } = props;
  const dateRange = props.parameters.parametersDateRange;
  const commits = useSelector((state: { plugin: FileTreeEvolutionState }) => state.plugin.commits);
  const dataState = useSelector((state: { plugin: FileTreeEvolutionState }) => state.plugin.dataState);

  const { fileTreeHistory, contributors } = useMemo(() => buildFileTreeHistory(commits), [commits]);

  // Setting the date range also makes the saga load the commits.
  useEffect(() => {
    store.dispatch(setDateRange(dateRange));
  }, [dateRange, store]);

  return (
    <div className="w-full h-full flex justify-center items-center" ref={props.chartContainerRef}>
      {dataState === DataState.FETCHING && <span className="loading loading-spinner loading-lg text-primary"></span>}
      {(dataState === DataState.EMPTY || (dataState === DataState.COMPLETE && commits.length === 0)) && <div>No data</div>}
      {dataState === DataState.COMPLETE && commits.length > 0 && (
        <FileTreeEvolution fileTreeHistory={fileTreeHistory} commits={commits} contributors={contributors} />
      )}
    </div>
  );
}

export default ChartContainer;
