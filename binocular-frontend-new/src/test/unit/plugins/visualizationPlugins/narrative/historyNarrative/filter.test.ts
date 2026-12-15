import { describe, it, expect } from 'vitest';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import type { AuthorType } from '../../../../../../types/data/authorType.ts';
import {
  allEventTypes,
  applyFilter,
  type AuthorSelection,
  authorSelectionOf,
  isFilterActive,
  matchesFilter,
  moduleOptions,
  type NarrativeFilter,
  noFilter,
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
    actorId: 'Alice <alice@example.com>',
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

// The user id of the new backend is a legacy account id, so authors are told apart by their git signature only
function author(id: number, signature: string, selected: boolean, accountId?: string): AuthorType {
  return {
    id,
    parent: -1,
    selected,
    color: { main: '#000', secondary: '#000' },
    user: {
      id: `legacy-${id}`,
      gitSignature: signature,
      account: accountId === undefined ? null : { localId: id, id: accountId, name: signature, user: null, platform: 'GitHub' },
    },
  };
}

const onlyAlice: AuthorSelection = { signatures: new Set(['Alice <alice@example.com>']), accountIds: new Set(['account-alice']) };
const onlyBob: AuthorSelection = { signatures: new Set(['Bob <bob@example.com>']), accountIds: new Set(['account-bob']) };

describe('historyNarrative filter', () => {
  it('U60.1 is active as soon as it hides an event type or chooses modules', () => {
    expect(isFilterActive(noFilter)).toBe(false);
    expect(isFilterActive(filter({ types: allEventTypes.filter((type) => type !== 'MERGE') }))).toBe(true);
    expect(isFilterActive(filter({ modules: ['src'] }))).toBe(true);
  });

  it('U60.2 lets an event pass if its type, modules and author all match, any value within a dimension', () => {
    const commit = event({ modules: ['src', 'docs'] });

    expect(matchesFilter(commit, noFilter)).toBe(true);
    expect(matchesFilter(commit, filter({ types: ['MERGE'] }))).toBe(false);
    expect(matchesFilter(commit, filter({ modules: ['docs'] }))).toBe(true);
    expect(matchesFilter(commit, filter({ modules: ['test'] }))).toBe(false);
    expect(matchesFilter(commit, noFilter, onlyAlice)).toBe(true);
    expect(matchesFilter(commit, noFilter, onlyBob)).toBe(false);
    expect(matchesFilter(commit, filter({ modules: ['test'] }), onlyAlice)).toBe(false);
  });

  it('U60.3 never lets events without actor pass an author selection, nor events without modules a module filter', () => {
    const closed = event({ type: 'ISSUE_CLOSED', source: 'ITS', actor: null, actorId: null, modules: [] });

    expect(matchesFilter(closed, noFilter)).toBe(true);
    expect(matchesFilter(closed, noFilter, onlyAlice)).toBe(false);
    expect(matchesFilter(closed, filter({ modules: ['src'] }))).toBe(false);
  });

  it('U60.4 returns the segments unchanged without an active filter and author selection', () => {
    const segments = [segment([event({})])];

    expect(applyFilter(segments, noFilter)).toBe(segments);
    expect(applyFilter(segments, noFilter, null)).toBe(segments);
    expect(applyFilter(segments, noFilter, onlyAlice)).not.toBe(segments);
  });

  it('U60.5 keeps only the matching events and derives the key figures from them, but keeps the summary', () => {
    const events = [
      event({ id: 'COMMIT:a1' }),
      event({ id: 'MERGE:m1', type: 'MERGE' }),
      event({ id: 'ISSUE_OPENED:1', type: 'ISSUE_OPENED', source: 'ITS', actorId: 'account-alice' }),
      event({ id: 'BUILD_FAILED:7', type: 'BUILD_FAILED', source: 'CI', actorId: 'account-alice' }),
      event({ id: 'COMMIT:b2', actor: 'Bob', actorId: 'Bob <bob@example.com>' }),
    ];

    const [filtered] = applyFilter([segment(events)], noFilter, onlyAlice);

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
    const withoutIssues = filter({ types: allEventTypes.filter((type) => type !== 'ISSUE_OPENED') });

    expect(applyFilter([segment(events)], withoutIssues)[0].topModule).toBe('src');
    expect(applyFilter([segment(events.slice(0, 2))], withoutIssues)[0].topModule).toBe('ui');
    expect(applyFilter([segment(events.slice(2, 3))], withoutMerges)[0].topModule).toBeNull();
  });

  it('U60.8 keeps a segment without matching events, with no actors and no top module', () => {
    const [filtered] = applyFilter([segment([event({})])], noFilter, onlyBob);

    expect(filtered.events).toEqual([]);
    expect(filtered.actors).toEqual([]);
    expect(filtered.topModule).toBeNull();
    expect(filtered.commitCount).toBe(0);
  });

  it('U60.9 offers modules alphabetically with their number of events, keeping chosen ones that are gone', () => {
    const segments = [segment([event({ modules: ['src', 'docs'] }), event({ modules: ['src'] })]), segment([event({ modules: [] })])];

    expect(moduleOptions(segments, [])).toEqual([
      { value: 'docs', count: 1 },
      { value: 'src', count: 2 },
    ]);
    expect(moduleOptions(segments, ['ui'])).toEqual([
      { value: 'docs', count: 1 },
      { value: 'src', count: 2 },
      { value: 'ui', count: 0 },
    ]);
  });

  it('U60.10 filters no author while the author list is missing or every author is chosen', () => {
    expect(authorSelectionOf(undefined)).toBeNull();
    expect(authorSelectionOf([])).toBeNull();
    expect(
      authorSelectionOf([author(1, 'Alice <alice@example.com>', true), author(2, 'Bob <bob@example.com>', true, 'account-bob')]),
    ).toBeNull();
  });

  it('U60.11 takes the git signatures of the chosen authors and the ids of the accounts assigned to them', () => {
    const selection = authorSelectionOf([
      author(1, 'Alice <alice@example.com>', true, 'account-alice'),
      author(2, 'Alice <alice@work.example.com>', true),
      author(3, 'Bob <bob@example.com>', false, 'account-bob'),
    ]);

    expect(selection).toEqual({
      signatures: new Set(['Alice <alice@example.com>', 'Alice <alice@work.example.com>']),
      accountIds: new Set(['account-alice']),
    });
  });

  it('U60.12 matches commits and merges by git signature, issues and builds by account id', () => {
    const accountsOnly: AuthorSelection = { signatures: new Set(), accountIds: new Set(['shared-id']) };
    const signaturesOnly: AuthorSelection = { signatures: new Set(['shared-id']), accountIds: new Set() };
    const merge = event({ type: 'MERGE', actorId: 'shared-id' });
    const build = event({ type: 'BUILD_SUCCEEDED', source: 'CI', actorId: 'shared-id' });
    const issue = event({ type: 'ISSUE_OPENED', source: 'ITS', actorId: 'shared-id' });

    expect(matchesFilter(merge, noFilter, signaturesOnly)).toBe(true);
    expect(matchesFilter(merge, noFilter, accountsOnly)).toBe(false);
    expect(matchesFilter(build, noFilter, accountsOnly)).toBe(true);
    expect(matchesFilter(build, noFilter, signaturesOnly)).toBe(false);
    expect(matchesFilter(issue, noFilter, accountsOnly)).toBe(true);
    expect(matchesFilter(issue, noFilter, signaturesOnly)).toBe(false);
  });
});
