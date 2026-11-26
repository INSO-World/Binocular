import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { NarrativeTimeline } from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/chart/narrativeTimeline.tsx';

const commit: DataPluginNarrativeEvent = {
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
};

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

const june = segment({
  summary: '4 commits by Alice and Bob, mostly in src.',
  topModule: 'src',
  actors: ['Alice', 'Bob'],
  commitCount: 4,
  issuesOpened: 2,
  events: [commit],
});
const july = segment({ start: '2024-07-01T00:00:00.000Z', end: '2024-08-01T00:00:00.000Z' });
const august = segment({
  start: '2024-08-01T00:00:00.000Z',
  end: '2024-09-01T00:00:00.000Z',
  summary: 'One commit.',
  topModule: 'docs',
  actors: ['Bob'],
  commitCount: 1,
  events: [commit],
});

describe('NarrativeTimeline', () => {
  it('C41.1 shows one card per segment in chronological order, named by its period', () => {
    render(<NarrativeTimeline segments={[june, july, august]} />);

    const cards = screen.getAllByTestId('narrativeSegment');
    expect(cards.map((card) => card.firstChild?.textContent)).toEqual(['June 2024', 'July 2024', 'August 2024']);
  });

  it('C41.2 shows bars, summary, top module and most active actors of a segment with events', () => {
    render(<NarrativeTimeline segments={[june]} />);

    const card = screen.getByTestId('narrativeSegment');
    expect(within(card).getByRole('img', { name: 'Activity' }).querySelectorAll('rect')).toHaveLength(6);
    expect(within(card).getByText('4 commits')).toBeInTheDocument();
    expect(within(card).getByText('2 issues opened')).toBeInTheDocument();
    expect(within(card).getByText('4 commits by Alice and Bob, mostly in src.')).toBeInTheDocument();
    expect(card).toHaveTextContent('Top module: src');
    expect(card).toHaveTextContent('Most active: Alice, Bob');
  });

  it('C41.3 scales the bars of all segments by the highest key figure of the timeline', () => {
    render(<NarrativeTimeline segments={[june, august]} />);

    const [juneBars, augustBars] = screen.getAllByRole('img', { name: 'Activity' }).map((svg) => svg.querySelectorAll('rect'));
    expect(juneBars[0].getAttribute('height')).toBe('48');
    expect(juneBars[2].getAttribute('height')).toBe('24');
    expect(augustBars[0].getAttribute('height')).toBe('12');
    expect(juneBars[1].getAttribute('height')).toBe('0');
  });

  it('C41.4 keeps a segment without events as a muted card with its summary only', () => {
    render(<NarrativeTimeline segments={[july]} />);

    const card = screen.getByTestId('narrativeSegment');
    expect(card).toHaveClass('opacity-60');
    expect(within(card).queryByRole('img', { name: 'Activity' })).toBeNull();
    expect(within(card).getByText('No activity.')).toBeInTheDocument();
    expect(card).not.toHaveTextContent('Top module');
    expect(card).not.toHaveTextContent('Most active');
  });

  it('C41.5 explains the bar colors in a legend with all six event types', () => {
    render(<NarrativeTimeline segments={[june]} />);

    const legend = screen.getByRole('list', { name: 'Legend' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Commits', 'Merges', 'Issues opened', 'Issues closed', 'Builds succeeded', 'Builds failed']);
  });
});
