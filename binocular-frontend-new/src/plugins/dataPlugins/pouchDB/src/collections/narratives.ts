import type { DataPluginNarratives, DataPluginNarrativeSegment } from '../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export default class Narratives implements DataPluginNarratives {
  constructor() {}

  // Not implemented: the narrative is composed by the Binocular backend, an exported database only holds the raw collections.
  public async getAll(): Promise<DataPluginNarrativeSegment[]> {
    return [];
  }
}
