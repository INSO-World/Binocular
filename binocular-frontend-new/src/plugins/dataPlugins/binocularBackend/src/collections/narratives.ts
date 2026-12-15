import { GraphQL } from '../utils.ts';
import { gql } from '@apollo/client';
import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeGranularity,
  DataPluginNarratives,
  DataPluginNarrativeSegment,
} from '../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export default class Narratives implements DataPluginNarratives {
  private readonly graphQl: GraphQL;

  constructor(endpoint: string) {
    this.graphQl = new GraphQL(endpoint);
  }

  /**
   * Loads the narrative of a period from the backend, which correlates the events and writes the summaries.
   * The result is not paginated, because a narrative is a closed sequence of gap-free segments.
   */
  public async getAll(from: string, to: string, granularity: DataPluginNarrativeGranularity): Promise<DataPluginNarrativeSegment[]> {
    console.log(`Getting Narrative (${granularity}) from ${from} to ${to}`);
    const response = await this.graphQl.client.query({
      query: gql`
        query ($granularity: NarrativeGranularity!, $since: Timestamp, $until: Timestamp) {
          narrative(granularity: $granularity, since: $since, until: $until) {
            granularity
            start
            end
            summary
            topModule
            actors
            commitCount
            mergeCount
            issuesOpened
            issuesClosed
            buildsSucceeded
            buildsFailed
            events {
              id
              type
              source
              entityKey
              timestamp
              title
              actor
              actorId
              modules
              relatedEntityKeys
              webUrl
            }
          }
        }
      `,
      // the backend treats `until` as exclusive, the data plugins treat `to` as inclusive
      variables: { granularity, since: new Date(from).getTime(), until: new Date(to).getTime() + 1 },
      // a narrative is derived from the whole database, so a cached one would hide newly indexed data
      fetchPolicy: 'no-cache',
    });
    return (response.data.narrative as DataPluginNarrativeSegment[]).map(convertToDataPluginNarrativeSegment);
  }
}

// copies the fields of the contract, which drops the `__typename` Apollo adds to every object
function convertToDataPluginNarrativeSegment(segment: DataPluginNarrativeSegment): DataPluginNarrativeSegment {
  return {
    granularity: segment.granularity,
    start: segment.start,
    end: segment.end,
    summary: segment.summary,
    topModule: segment.topModule,
    actors: segment.actors,
    commitCount: segment.commitCount,
    mergeCount: segment.mergeCount,
    issuesOpened: segment.issuesOpened,
    issuesClosed: segment.issuesClosed,
    buildsSucceeded: segment.buildsSucceeded,
    buildsFailed: segment.buildsFailed,
    events: segment.events.map(convertToDataPluginNarrativeEvent),
  };
}

function convertToDataPluginNarrativeEvent(event: DataPluginNarrativeEvent): DataPluginNarrativeEvent {
  return {
    id: event.id,
    type: event.type,
    source: event.source,
    entityKey: event.entityKey,
    timestamp: event.timestamp,
    title: event.title,
    actor: event.actor,
    actorId: event.actorId,
    modules: event.modules,
    relatedEntityKeys: event.relatedEntityKeys,
    webUrl: event.webUrl,
  };
}
