import { describe, it, expect } from 'vitest';

import type { DataPluginNarrativeSegment } from '../../../../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import {
  activityOf,
  formatActors,
  formatSegmentPeriod,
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
  });

  it('U59.4 names a week segment by its Monday and its Sunday, as the end is exclusive', () => {
    const week = segment({ granularity: 'WEEK', start: '2024-06-03T00:00:00.000Z', end: '2024-06-10T00:00:00.000Z' });
    const turnOfYear = segment({ granularity: 'WEEK', start: '2024-12-30T00:00:00.000Z', end: '2025-01-06T00:00:00.000Z' });

    expect(formatSegmentPeriod(week)).toBe('3 Jun – 9 Jun 2024');
    expect(formatSegmentPeriod(turnOfYear)).toBe('30 Dec – 5 Jan 2025');
  });

  it('U59.5 shows the three most active actors and how many more there are', () => {
    expect(formatActors([])).toBeNull();
    expect(formatActors(['Alice', 'Bob'])).toBe('Alice, Bob');
    expect(formatActors(['Alice', 'Bob', 'Carol'])).toBe('Alice, Bob, Carol');
    expect(formatActors(['Alice', 'Bob', 'Carol', 'Dave', 'Eve'])).toBe('Alice, Bob, Carol +2');
  });
});
