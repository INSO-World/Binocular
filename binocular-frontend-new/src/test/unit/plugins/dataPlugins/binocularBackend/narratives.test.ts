import { describe, it, expect, vi, beforeEach } from 'vitest';

// The collection talks to the backend through the Apollo client created in utils.ts; replace it by a fake.
const queryMock = vi.hoisted(() => vi.fn());
vi.mock('../../../../../plugins/dataPlugins/binocularBackend/src/utils.ts', () => ({
  GraphQL: class {
    client = { query: queryMock };
  },
}));

const { default: Narratives } = await import('../../../../../plugins/dataPlugins/binocularBackend/src/collections/narratives.ts');

const FROM = '2025-03-01T00:00:00.000Z';
const TO = '2025-03-31T23:59:59.000Z';

const event = {
  id: 'COMMIT:a1',
  type: 'COMMIT',
  source: 'VCS',
  entityKey: 'VCS:a1',
  timestamp: '2025-03-07T07:40:24.000Z',
  title: 'Add resolver',
  actor: 'Jane Doe',
  actorId: 'Jane Doe <jane@example.com>',
  modules: ['web'],
  relatedEntityKeys: ['ITS:283'],
  webUrl: null,
};

const segment = {
  granularity: 'MONTH',
  start: '2025-03-01T00:00:00.000Z',
  end: '2025-04-01T00:00:00.000Z',
  summary: '1 commit by 1 contributor, mostly in web.',
  topModule: 'web',
  actors: ['Jane Doe'],
  commitCount: 1,
  mergeCount: 0,
  issuesOpened: 0,
  issuesClosed: 0,
  buildsSucceeded: 0,
  buildsFailed: 0,
};

// what the backend answers: Apollo adds `__typename` to every object
const backendSegment = { __typename: 'NarrativeSegment', ...segment, events: [{ __typename: 'NarrativeEvent', ...event }] };

describe('binocularBackend narratives', () => {
  beforeEach(() => {
    queryMock.mockReset();
    queryMock.mockResolvedValue({ data: { narrative: [backendSegment] } });
  });

  it('U57.1 queries the granularity and the period, with the inclusive end made exclusive', async () => {
    await new Narratives('/graphQl').getAll(FROM, TO, 'WEEK');

    expect(queryMock).toHaveBeenCalledTimes(1);
    const options = queryMock.mock.calls[0][0];
    expect(options.variables).toEqual({ granularity: 'WEEK', since: new Date(FROM).getTime(), until: new Date(TO).getTime() + 1 });
    expect(options.fetchPolicy).toBe('no-cache');
  });

  it('U57.2 returns segments and events with the fields of the contract only', async () => {
    const segments = await new Narratives('/graphQl').getAll(FROM, TO, 'MONTH');

    expect(segments).toEqual([{ ...segment, events: [event] }]);
    expect(segments[0]).not.toHaveProperty('__typename');
    expect(segments[0].events[0]).not.toHaveProperty('__typename');
  });

  it('U57.3 returns an empty array when the period has no events', async () => {
    queryMock.mockResolvedValue({ data: { narrative: [] } });

    expect(await new Narratives('/graphQl').getAll(FROM, TO, 'MONTH')).toEqual([]);
  });
});
