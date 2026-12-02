import { describe, it, expect } from 'vitest';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import {
  allEventTypes,
  applyFilter,
  isFilterActive,
  matchesFilter,
  moduleOptions,
  type NarrativeFilter,
  noFilter,
  personOptions,
} from '../../../../../../plugins/visualizationPlugins/narrative/historyNarrative/src/utilities/filter.ts';

function event(overrides: Partial<DataPluginNarrativeEvent>): DataPluginNarrativeEvent {
  return {
    id: 'COMMIT:a1',
    type: 'COMMIT',
    source: 'VCS',
    entityKey: 'VCS:a1',
    timestamp: '2024-06-05T10:00:00.000Z',
    title: 'Add parser',
    actor: 'Alice',
    modules: ['src'],
    relatedEntityKeys: [],
    webUrl: null,
    ...overrides,
  };
}

function segment(events: DataPluginNarrativeEvent[]): DataPluginNarrativeSegment {
  return {
    granularity: 'MONTH',
    start: '2024-06-01T00:00:00.000Z',
    end: '2024-07-01T00:00:00.000Z',
    summary: 'Summary of the whole segment.',
    topModule: 'src',
    actors: ['Alice'],
    commitCount: 9,
    mergeCount: 9,
    issuesOpened: 9,
    issuesClosed: 9,
    buildsSucceeded: 9,
    buildsFailed: 9,
    events,
  };
}

const filter = (overrides: Partial<NarrativeFilter>): NarrativeFilter => ({ ...noFilter, ...overrides });

describe('historyNarrative filter', () => {
  it('U60.1 is active as soon as it hides an event type, or chooses persons or modules', () => {
    expect(isFilterActive(noFilter)).toBe(false);
    expect(isFilterActive(filter({ types: allEventTypes.filter((type) => type !== 'MERGE') }))).toBe(true);
    expect(isFilterActive(filter({ persons: ['Alice'] }))).toBe(true);
    expect(isFilterActive(filter({ modules: ['src'] }))).toBe(true);
  });

  it('U60.2 lets an event pass if its type, actor and modules all match, any value within a dimension', () => {
    const commit = event({ actor: 'Alice', modules: ['src', 'docs'] });

    expect(matchesFilter(commit, noFilter)).toBe(true);
    expect(matchesFilter(commit, filter({ types: ['MERGE'] }))).toBe(false);
    expect(matchesFilter(commit, filter({ persons: ['Bob', 'Alice'] }))).toBe(true);
    expect(matchesFilter(commit, filter({ persons: ['Bob'] }))).toBe(false);
    expect(matchesFilter(commit, filter({ modules: ['docs'] }))).toBe(true);
    expect(matchesFilter(commit, filter({ modules: ['test'] }))).toBe(false);
    expect(matchesFilter(commit, filter({ persons: ['Alice'], modules: ['test'] }))).toBe(false);
  });

  it('U60.3 never lets events without actor pass a person filter, nor events without modules a module filter', () => {
    const closed = event({ type: 'ISSUE_CLOSED', source: 'ITS', actor: null, modules: [] });

    expect(matchesFilter(closed, noFilter)).toBe(true);
    expect(matchesFilter(closed, filter({ persons: ['Alice'] }))).toBe(false);
    expect(matchesFilter(closed, filter({ modules: ['src'] }))).toBe(false);
  });

  it('U60.4 returns the segments unchanged without an active filter', () => {
    const segments = [segment([event({})])];

    expect(applyFilter(segments, noFilter)).toBe(segments);
  });

  it('U60.5 keeps only the matching events and derives the key figures from them, but keeps the summary', () => {
    const events = [
      event({ id: 'COMMIT:a1' }),
      event({ id: 'MERGE:m1', type: 'MERGE' }),
      event({ id: 'ISSUE_OPENED:1', type: 'ISSUE_OPENED', source: 'ITS' }),
      event({ id: 'BUILD_FAILED:7', type: 'BUILD_FAILED', source: 'CI' }),
      event({ id: 'COMMIT:b2', actor: 'Bob' }),
    ];

    const [filtered] = applyFilter([segment(events)], filter({ persons: ['Alice'] }));

    expect(filtered.events.map((e) => e.id)).toEqual(['COMMIT:a1', 'MERGE:m1', 'ISSUE_OPENED:1', 'BUILD_FAILED:7']);
    expect([
      filtered.commitCount,
      filtered.mergeCount,
      filtered.issuesOpened,
      filtered.issuesClosed,
      filtered.buildsSucceeded,
      filtered.buildsFailed,
    ]).toEqual([1, 1, 1, 0, 0, 1]);
    expect(filtered.summary).toBe('Summary of the whole segment.');
    expect(filtered.start).toBe('2024-06-01T00:00:00.000Z');
  });

  it('U60.6 orders the actors by their events like the backend, alphabetically by code point on a tie', () => {
    const events = [
      event({ actor: 'bob' }),
      event({ actor: 'Carol' }),
      event({ actor: 'Alice' }),
      event({ actor: 'Alice' }),
      event({ actor: null, type: 'ISSUE_CLOSED', source: 'ITS' }),
    ];

    const [filtered] = applyFilter([segment(events)], filter({ types: allEventTypes.filter((type) => type !== 'MERGE') }));

    expect(filtered.actors).toEqual(['Alice', 'Carol', 'bob']);
  });

  it('U60.7 takes the top module from commits and merges only, alphabetically on a tie, and none without them', () => {
    const events = [
      event({ modules: ['ui', 'src'] }),
      event({ type: 'MERGE', modules: ['ui'] }),
      event({ type: 'BUILD_FAILED', source: 'CI', modules: ['docs', 'docs'] }),
      event({ modules: ['src'] }),
    ];
    const withoutMerges = filter({ types: allEventTypes.filter((type) => type !== 'MERGE') });

    expect(applyFilter([segment(events)], filter({ persons: ['Alice'] }))[0].topModule).toBe('src');
    expect(applyFilter([segment(events.slice(0, 2))], filter({ persons: ['Alice'] }))[0].topModule).toBe('ui');
    expect(applyFilter([segment(events.slice(2, 3))], withoutMerges)[0].topModule).toBeNull();
  });

  it('U60.8 keeps a segment without matching events, with no actors and no top module', () => {
    const [filtered] = applyFilter([segment([event({})])], filter({ persons: ['Bob'] }));

    expect(filtered.events).toEqual([]);
    expect(filtered.actors).toEqual([]);
    expect(filtered.topModule).toBeNull();
    expect(filtered.commitCount).toBe(0);
  });

  it('U60.9 offers persons and modules alphabetically with their number of events, keeping chosen ones that are gone', () => {
    const segments = [
      segment([event({ actor: 'bob', modules: ['src', 'docs'] }), event({ actor: 'Alice', modules: ['src'] }), event({ actor: null })]),
      segment([event({ actor: 'Alice', modules: [] })]),
    ];

    expect(personOptions(segments, [])).toEqual([
      { value: 'Alice', count: 2 },
      { value: 'bob', count: 1 },
    ]);
    expect(personOptions(segments, ['Carol', 'bob'])).toEqual([
      { value: 'Alice', count: 2 },
      { value: 'bob', count: 1 },
      { value: 'Carol', count: 0 },
    ]);
    expect(moduleOptions(segments, ['ui'])).toEqual([
      { value: 'docs', count: 1 },
      { value: 'src', count: 3 },
      { value: 'ui', count: 0 },
    ]);
  });
});
