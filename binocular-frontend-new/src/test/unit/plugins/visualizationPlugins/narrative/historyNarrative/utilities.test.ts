import { describe, it, expect } from 'vitest';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import {
  activityOf,
  findSegmentOf,
  formatActors,
  formatEntityKey,
  formatEntityRef,
  formatEventTime,
  formatSegmentPeriod,
  isAbout,
  maxActivity,
} from '../../../../../../plugins/visualizationPlugins/narrative/historyNarrative/src/utilities/utilities.ts';

function segment(overrides: Partial<DataPluginNarrativeSegment> = {}): DataPluginNarrativeSegment {
  return {
    granularity: 'MONTH',
    start: '2024-06-01T00:00:00.000Z',
    end: '2024-07-01T00:00:00.000Z',
    summary: 'No activity.',
    topModule: null,
    actors: [],
    commitCount: 0,
    mergeCount: 0,
    issuesOpened: 0,
    issuesClosed: 0,
    buildsSucceeded: 0,
    buildsFailed: 0,
    events: [],
    ...overrides,
  };
}

describe('historyNarrative utilities', () => {
  it('U59.1 lists the key figures of a segment in a fixed order, one per event type', () => {
    const activity = activityOf(
      segment({ commitCount: 1, mergeCount: 2, issuesOpened: 3, issuesClosed: 4, buildsSucceeded: 5, buildsFailed: 6 }),
    );

    expect(activity.map((a) => [a.type, a.count])).toEqual([
      ['COMMIT', 1],
      ['MERGE', 2],
      ['ISSUE_OPENED', 3],
      ['ISSUE_CLOSED', 4],
      ['BUILD_SUCCEEDED', 5],
      ['BUILD_FAILED', 6],
    ]);
    expect(activity[0]).toMatchObject({ label: 'Commits', color: '#3b82f6' });
  });

  it('U59.2 finds the highest key figure over all segments', () => {
    expect(maxActivity([segment({ commitCount: 3 }), segment({ issuesClosed: 7 }), segment()])).toBe(7);
    expect(maxActivity([segment()])).toBe(0);
    expect(maxActivity([])).toBe(0);
  });

  it('U59.3 names a month segment by month and year', () => {
    expect(formatSegmentPeriod(segment())).toBe('June 2024');
    expect(formatSegmentPeriod(segment({ start: '2024-09-01T00:00:00.000Z' }))).toBe('September 2024');
  });

  it('U59.4 names a week segment by its Monday and its Sunday, as the end is exclusive', () => {
    const week = segment({ granularity: 'WEEK', start: '2024-06-03T00:00:00.000Z', end: '2024-06-10T00:00:00.000Z' });
    const turnOfYear = segment({ granularity: 'WEEK', start: '2024-12-30T00:00:00.000Z', end: '2025-01-06T00:00:00.000Z' });

    expect(formatSegmentPeriod(week)).toBe('3 Jun – 9 Jun 2024');
    expect(formatSegmentPeriod(turnOfYear)).toBe('30 Dec – 5 Jan 2025');
    expect(formatSegmentPeriod(segment({ granularity: 'WEEK', start: '2024-09-30T00:00:00.000Z', end: '2024-10-07T00:00:00.000Z' }))).toBe(
      '30 Sep – 6 Oct 2024',
    );
  });

  it('U59.5 shows the three most active actors and how many more there are', () => {
    expect(formatActors([])).toBeNull();
    expect(formatActors(['Alice', 'Bob'])).toBe('Alice, Bob');
    expect(formatActors(['Alice', 'Bob', 'Carol'])).toBe('Alice, Bob, Carol');
    expect(formatActors(['Alice', 'Bob', 'Carol', 'Dave', 'Eve'])).toBe('Alice, Bob, Carol +2');
  });

  it('U59.6 shows the date and time of an event in UTC', () => {
    expect(formatEventTime('2024-06-05T08:00:00.000Z')).toBe('5 Jun 2024, 08:00');
    expect(formatEventTime('2024-12-31T23:30:00.000Z')).toBe('31 Dec 2024, 23:30');
    expect(formatEventTime('2024-09-01T07:05:00.000Z')).toBe('1 Sep 2024, 07:05');
  });

  it('U59.7 names commits by their short hash, issues and builds by their number', () => {
    expect(formatEntityRef('VCS:a1b2c3d4e5f6')).toBe('a1b2c3d');
    expect(formatEntityRef('ITS:12')).toBe('#12');
    expect(formatEntityRef('CI:7')).toBe('#7');
    expect(formatEntityKey('VCS:a1b2c3d4e5f6')).toBe('Commit a1b2c3d');
    expect(formatEntityKey('ITS:12')).toBe('Issue #12');
    expect(formatEntityKey('CI:7')).toBe('Build #7');
    expect(formatEntityRef('XYZ:1')).toBe('XYZ:1');
    expect(formatEntityKey('XYZ:1')).toBe('XYZ:1');
  });

  it('U59.8 finds the segment to follow an entity into, preferring the selected one', () => {
    const about = (entityKey: string) => ({ entityKey }) as DataPluginNarrativeEvent;
    const june = segment({ events: [about('ITS:1'), about('VCS:a1')] });
    const july = segment({ start: '2024-07-01T00:00:00.000Z', events: [about('VCS:b2')] });
    const august = segment({ start: '2024-08-01T00:00:00.000Z', events: [about('ITS:1')] });
    const segments = [june, july, august];

    expect(findSegmentOf(segments, 'ITS:1', august.start)).toBe(august.start);
    expect(findSegmentOf(segments, 'ITS:1', july.start)).toBe(june.start);
    expect(findSegmentOf(segments, 'ITS:1', null)).toBe(june.start);
    expect(findSegmentOf(segments, 'CI:9', june.start)).toBeNull();
  });

  it('U59.9 tells whether an event is about an entity, and never about none', () => {
    const event = { entityKey: 'ITS:1' } as DataPluginNarrativeEvent;

    expect(isAbout(event, 'ITS:1')).toBe(true);
    expect(isAbout(event, 'ITS:2')).toBe(false);
    expect(isAbout(event, null)).toBe(false);
  });
});
