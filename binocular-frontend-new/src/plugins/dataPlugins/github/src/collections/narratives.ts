import type { DataPluginNarratives, DataPluginNarrativeSegment } from '../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export default class Narratives implements DataPluginNarratives {
  constructor() {}

  // Not implemented: the narrative is composed by the Binocular backend, the GitHub API only delivers the raw data.
  public async getAll(): Promise<DataPluginNarrativeSegment[]> {
    return [];
  }
}
