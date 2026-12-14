import PreviewImage from '../assets/thumbnail.svg';
import type { VisualizationPlugin } from '../../../../interfaces/visualizationPlugin.ts';
import type { CommitWithFileChanges } from '../../../../interfaces/dataPluginInterfaces/dataPluginCommits.ts';
import { VisualizationPluginMetadataCategory } from '../../../../interfaces/visualizationPluginInterfaces/visualizationPluginMetadata.ts';
import ChartContainer from './chart/chartContainer.tsx';
import Settings, { type FileTreeEvolutionSettings } from './settings/settings.tsx';
import Help from './help/help.tsx';
import Reducer from './reducer';

const FileTreeEvolution: VisualizationPlugin<FileTreeEvolutionSettings, CommitWithFileChanges> = {
  name: 'File Tree Evolution',
  chartComponent: ChartContainer,
  settingsComponent: Settings,
  helpComponent: Help,
  dataConnectionName: 'commits',
  defaultSettings: {},
  export: {
    // TODO: return the chart once the export is supported
    getSVGData: () => '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
  },
  capabilities: {
    popoutOnly: false,
    export: false,
  },
  images: {
    thumbnail: PreviewImage,
  },
  metadata: {
    category: VisualizationPluginMetadataCategory.Commits,
    recommended: false,
    // TODO: add a description. Without one, the menu shows no info button for the visualization.
    // Only the Binocular backend provides the line counts that determine the size of the files.
    compatibility: { binocularBackend: true, githubAPI: false, mockData: false, pouchDB: false, github: true, gitlab: true },
  },
  reducer: Reducer,
  // TODO: replace with ./saga once it loads the data through the data plugin
  saga: function* () {},
};

export default FileTreeEvolution;
