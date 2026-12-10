import type { DataPluginNarrativeSegment } from '../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import type { VisualizationPlugin } from '../../../../interfaces/visualizationPlugin.ts';
import { VisualizationPluginMetadataCategory } from '../../../../interfaces/visualizationPluginInterfaces/visualizationPluginMetadata.ts';
import PreviewImage from '../assets/thumbnail.svg';
import Chart from './chart/chart.tsx';
import { Help } from './help/help.tsx';
import Reducer from './reducer';
import Saga from './saga';
import { Settings, type NarrativeSettings } from './settings/settings.tsx';

const HistoryNarrative: VisualizationPlugin<NarrativeSettings, DataPluginNarrativeSegment> = {
  name: 'History Narrative',
  chartComponent: Chart,
  settingsComponent: Settings,
  dataConnectionName: 'narratives',
  helpComponent: Help,
  defaultSettings: {
    granularity: 'MONTH',
  },
  export: {
    getSVGData: () => '',
  },
  capabilities: {
    popoutOnly: false,
    export: false,
  },
  images: {
    thumbnail: PreviewImage,
  },
  metadata: {
    category: VisualizationPluginMetadataCategory.Narrative,
    recommended: false,
    description: 'A timeline that tells the history of a project by correlating commits, issues and builds.',
    compatibility: {
      binocularBackend: true,
      // The GitHub data plugin has no narrative, only the Binocular backend composes one
      github: false,
      githubAPI: false,
      gitlab: false,
      mockData: true,
      pouchDB: false,
    },
  },
  reducer: Reducer,
  saga: Saga,
};

export default HistoryNarrative;
