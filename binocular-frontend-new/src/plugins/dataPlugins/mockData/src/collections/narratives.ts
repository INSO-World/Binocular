import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeEventType,
  DataPluginNarrativeGranularity,
  DataPluginNarratives,
  DataPluginNarrativeSegment,
} from '../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

// Actor ids of the testers: the git signature of their mocked user for VCS events, the id of their mocked account otherwise,
// see users.ts and accounts.ts
const signatures: Record<string, string> = { 'Tester One': 'tester@github.com', 'Tester Two': 'tester2@github.com' };
const accountIds: Record<string, string> = { 'Tester One': '1', 'Tester Two': '2' };

// Mocked history in chronological order: activity in June and August 2024, none in July.
const events: DataPluginNarrativeEvent[] = [
  event('ISSUE_OPENED', '1', '2024-06-01T10:00:00.000Z', 'Set up project', 'Tester Two', ['(root)', 'src'], ['VCS:a1']),
  event('COMMIT', 'a1', '2024-06-03T09:00:00.000Z', 'Add project skeleton', 'Tester One', ['(root)', 'src'], ['ITS:1', 'CI:1']),
  event('BUILD_FAILED', '1', '2024-06-03T09:05:00.000Z', 'CI', 'Tester One', ['(root)', 'src'], ['VCS:a1']),
  event('COMMIT', 'b2', '2024-06-04T14:00:00.000Z', 'Fix build configuration', 'Tester One', ['(root)'], ['CI:2']),
  event('BUILD_SUCCEEDED', '2', '2024-06-04T14:06:00.000Z', 'CI', 'Tester One', ['(root)'], ['VCS:b2']),
  event('ISSUE_CLOSED', '1', '2024-06-05T08:00:00.000Z', 'Set up project', null, ['(root)', 'src'], ['VCS:a1']),
  event('ISSUE_OPENED', '2', '2024-06-17T16:00:00.000Z', 'Import data', 'Tester One', ['src'], ['VCS:c3']),
  event('COMMIT', 'c3', '2024-06-18T11:30:00.000Z', 'Add data import', 'Tester Two', ['src'], ['ITS:2']),
  event('COMMIT', 'd4', '2024-08-05T10:00:00.000Z', 'Add documentation', 'Tester Two', ['docs'], []),
  event('MERGE', 'e5', '2024-08-06T15:00:00.000Z', "Merge branch 'feature/import'", 'Tester One', ['docs', 'src'], ['CI:3']),
  event('BUILD_SUCCEEDED', '3', '2024-08-06T15:04:00.000Z', 'CI', 'Tester One', ['docs', 'src'], ['VCS:e5']),
  event('ISSUE_CLOSED', '2', '2024-08-07T09:00:00.000Z', 'Import data', null, ['src'], ['VCS:c3']),
];

export default class Narratives implements DataPluginNarratives {
  constructor() {}

  public async getAll(from: string, to: string, granularity: DataPluginNarrativeGranularity) {
    console.log(`Getting Narrative (${granularity}) from ${from} to ${to}`);
    const first = new Date(from).getTime();
    const last = new Date(to).getTime();
    return new Promise<DataPluginNarrativeSegment[]>((resolve) => {
      resolve(
        segmentsOf(
          events.filter((e) => new Date(e.timestamp).getTime() >= first && new Date(e.timestamp).getTime() <= last),
          granularity,
        ),
      );
    });
  }
}

function event(
  type: DataPluginNarrativeEventType,
  ref: string,
  timestamp: string,
  title: string,
  actor: string | null,
  modules: string[],
  relatedEntityKeys: string[],
): DataPluginNarrativeEvent {
  const source = type === 'COMMIT' || type === 'MERGE' ? 'VCS' : type.startsWith('ISSUE') ? 'ITS' : 'CI';
  return {
    id: `${type}:${ref}`,
    type,
    source,
    entityKey: `${source}:${ref}`,
    timestamp,
    title,
    actor,
    actorId: actor === null ? null : (source === 'VCS' ? signatures : accountIds)[actor],
    modules,
    relatedEntityKeys,
    webUrl: null,
  };
}

// Cuts the events into gap-free segments from the period of the first event to the period of the last one.
function segmentsOf(
  narrativeEvents: DataPluginNarrativeEvent[],
  granularity: DataPluginNarrativeGranularity,
): DataPluginNarrativeSegment[] {
  if (narrativeEvents.length === 0) {
    return [];
  }
  const segments: DataPluginNarrativeSegment[] = [];
  const lastStart = startOf(new Date(narrativeEvents[narrativeEvents.length - 1].timestamp), granularity);
  for (let start = startOf(new Date(narrativeEvents[0].timestamp), granularity); start <= lastStart; start = endOf(start, granularity)) {
    const end = endOf(start, granularity);
    const segmentEvents = narrativeEvents.filter((e) => new Date(e.timestamp) >= start && new Date(e.timestamp) < end);
    const count = (type: DataPluginNarrativeEventType) => segmentEvents.filter((e) => e.type === type).length;
    segments.push({
      granularity,
      start: start.toISOString(),
      end: end.toISOString(),
      summary: segmentEvents.length === 0 ? 'No activity.' : `${segmentEvents.length} mocked events.`,
      topModule: mostFrequent(segmentEvents.filter((e) => e.source === 'VCS').flatMap((e) => e.modules))[0] ?? null,
      actors: mostFrequent(segmentEvents.flatMap((e) => (e.actor === null ? [] : [e.actor]))),
      commitCount: count('COMMIT'),
      mergeCount: count('MERGE'),
      issuesOpened: count('ISSUE_OPENED'),
      issuesClosed: count('ISSUE_CLOSED'),
      buildsSucceeded: count('BUILD_SUCCEEDED'),
      buildsFailed: count('BUILD_FAILED'),
      events: segmentEvents,
    });
  }
  return segments;
}

// Midnight (UTC) of the first day of the month or of the Monday of the week.
function startOf(date: Date, granularity: DataPluginNarrativeGranularity): Date {
  if (granularity === 'MONTH') {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  }
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday));
}

function endOf(start: Date, granularity: DataPluginNarrativeGranularity): Date {
  return granularity === 'MONTH'
    ? new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
    : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 7));
}

// Distinct values, most frequent first, alphabetically on a tie.
function mostFrequent(values: string[]): string[] {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value]) => value);
}
