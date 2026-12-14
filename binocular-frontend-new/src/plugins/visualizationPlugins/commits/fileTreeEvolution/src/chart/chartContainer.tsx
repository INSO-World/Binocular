import type { VisualizationPluginProperties } from '../../../../../interfaces/visualizationPluginInterfaces/visualizationPluginProperties.ts';
import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';
import type { FileTreeEvolutionSettings } from '../settings/settings.tsx';

/**
 * Connects the dashboard with the chart.
 */
function ChartContainer(props: VisualizationPluginProperties<FileTreeEvolutionSettings, CommitWithFileChanges>) {
  return (
    <div className="w-full h-full flex justify-center items-center" ref={props.chartContainerRef}>
      {/* TODO: show the chart */}
      <div>File Tree Evolution (work in progress)</div>
    </div>
  );
}

export default ChartContainer;
