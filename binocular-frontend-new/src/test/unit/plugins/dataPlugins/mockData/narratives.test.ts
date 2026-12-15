import { describe, it, expect } from 'vitest';

import Narratives from '../../../../../plugins/dataPlugins/mockData/src/collections/narratives.ts';

const FROM = '2024-01-01T00:00:00.000Z';
const TO = '2024-12-31T23:59:59.000Z';
const WEEK_IN_MS = 7 * 24 * 60 * 60 * 1000;

describe('mockData narratives', () => {
  const narratives = new Narratives();

  it('U58.1 cuts the mocked history into gap-free months, including the empty July', async () => {
    const segments = await narratives.getAll(FROM, TO, 'MONTH');

    expect(segments.map((s) => s.start)).toEqual(['2024-06-01T00:00:00.000Z', '2024-07-01T00:00:00.000Z', '2024-08-01T00:00:00.000Z']);
    expect(segments.map((s) => s.end)).toEqual(['2024-07-01T00:00:00.000Z', '2024-08-01T00:00:00.000Z', '2024-09-01T00:00:00.000Z']);
    expect(segments.map((s) => s.events.length)).toEqual([8, 0, 4]);
    expect(segments[1].summary).toBe('No activity.');
    expect(segments[1].topModule).toBeNull();
    expect(segments[1].actors).toEqual([]);
  });

  it('U58.2 derives key figures, actors and top module of a segment from its events', async () => {
    const june = (await narratives.getAll(FROM, TO, 'MONTH'))[0];

    expect(june.granularity).toBe('MONTH');
    expect(june.commitCount).toBe(3);
    expect(june.mergeCount).toBe(0);
    expect(june.issuesOpened).toBe(2);
    expect(june.issuesClosed).toBe(1);
    expect(june.buildsSucceeded).toBe(1);
    expect(june.buildsFailed).toBe(1);
    // Tester One caused five events, Tester Two two
    expect(june.actors).toEqual(['Tester One', 'Tester Two']);
    // (root) and src are touched by two commits each, the tie goes to the alphabetically first
    expect(june.topModule).toBe('(root)');
  });

  it('U58.3 cuts the mocked history into consecutive weeks starting on Monday', async () => {
    const segments = await narratives.getAll(FROM, TO, 'WEEK');

    expect(segments).toHaveLength(11);
    expect(segments[0].start).toBe('2024-05-27T00:00:00.000Z');
    segments.forEach((segment, index) => {
      const start = new Date(segment.start);
      expect(start.getUTCDay()).toBe(1);
      expect(new Date(segment.end).getTime() - start.getTime()).toBe(WEEK_IN_MS);
      if (index > 0) {
        expect(segment.start).toBe(segments[index - 1].end);
      }
    });
    expect(segments.flatMap((s) => s.events)).toHaveLength(12);
  });

  it('U58.4 only includes events inside the requested period', async () => {
    const segments = await narratives.getAll('2024-08-01T00:00:00.000Z', '2024-08-31T23:59:59.000Z', 'MONTH');

    expect(segments).toHaveLength(1);
    expect(segments[0].events.map((e) => e.id)).toEqual(['COMMIT:d4', 'MERGE:e5', 'BUILD_SUCCEEDED:3', 'ISSUE_CLOSED:2']);
  });

  it('U58.5 returns an empty array for a period without events', async () => {
    expect(await narratives.getAll('2023-01-01T00:00:00.000Z', '2023-12-31T23:59:59.000Z', 'MONTH')).toEqual([]);
  });

  it('U58.6 gives every event with an actor the git signature of the mocked user or the id of the mocked account of that tester', async () => {
    const events = (await narratives.getAll(FROM, TO, 'MONTH')).flatMap((segment) => segment.events);
    const vcs = events.filter((event) => event.source === 'VCS' && event.actor !== null);
    const others = events.filter((event) => event.source !== 'VCS' && event.actor !== null);

    vcs.forEach((event) => expect(event.actorId).toBe(event.actor === 'Tester One' ? 'tester@github.com' : 'tester2@github.com'));
    others.forEach((event) => expect(event.actorId).toBe(event.actor === 'Tester One' ? '1' : '2'));
    expect(vcs.length).toBeGreaterThan(0);
    expect(others.length).toBeGreaterThan(0);
    events.filter((event) => event.actor === null).forEach((event) => expect(event.actorId).toBeNull());
  });
});
