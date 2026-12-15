import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { useState } from 'react';
import { NarrativeTimeline } from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/chart/narrativeTimeline.tsx';
import {
  allEventTypes,
  type AuthorSelection,
  noFilter,
} from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/utilities/filter.ts';

// Keeps the filter state like chart.tsx does, the authors come from the global author list
const Timeline = (props: { segments: DataPluginNarrativeSegment[]; authors?: AuthorSelection | null }) => {
  const [filter, setFilter] = useState(noFilter);
  return <NarrativeTimeline segments={props.segments} filter={filter} authors={props.authors ?? null} onFilterChange={setFilter} />;
};

// Only Bob is chosen in the Authors tab
const onlyBob: AuthorSelection = { signatures: new Set(['Bob <bob@example.com>']), accountIds: new Set(['account-bob']) };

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

// Issue #1 is opened and fixed by commit a1 in June, and closed in August
const issueOpened = event({
  id: 'ISSUE_OPENED:1',
  type: 'ISSUE_OPENED',
  source: 'ITS',
  entityKey: 'ITS:1',
  timestamp: '2024-06-03T09:00:00.000Z',
  title: 'Parser crashes',
  actor: 'Bob',
  actorId: 'account-bob',
  relatedEntityKeys: ['VCS:a1'],
});
const commit = event({ relatedEntityKeys: ['ITS:1'] });
const issueClosed = event({
  id: 'ISSUE_CLOSED:1',
  type: 'ISSUE_CLOSED',
  source: 'ITS',
  entityKey: 'ITS:1',
  timestamp: '2024-08-02T09:00:00.000Z',
  title: 'Parser crashes',
  actor: null,
  actorId: null,
  relatedEntityKeys: ['VCS:a1'],
});

const june = segment({
  summary: '4 commits by Alice and Bob, mostly in src.',
  topModule: 'src',
  actors: ['Alice', 'Bob'],
  commitCount: 4,
  issuesOpened: 2,
  events: [issueOpened, commit],
});
const july = segment({ start: '2024-07-01T00:00:00.000Z', end: '2024-08-01T00:00:00.000Z' });
const august = segment({
  start: '2024-08-01T00:00:00.000Z',
  end: '2024-09-01T00:00:00.000Z',
  summary: 'One issue closed.',
  topModule: 'docs',
  actors: ['Bob'],
  commitCount: 1,
  events: [issueClosed],
});

const cardOf = (period: string) => screen.getAllByTestId('narrativeSegment').find((card) => card.firstChild?.textContent === period)!;
const details = () => screen.queryByRole('region', { name: 'Segment details' });

describe('NarrativeTimeline', () => {
  it('C41.1 shows one card per segment in chronological order, named by its period', () => {
    render(<Timeline segments={[june, july, august]} />);

    const cards = screen.getAllByTestId('narrativeSegment');
    expect(cards.map((card) => card.firstChild?.textContent)).toEqual(['June 2024', 'July 2024', 'August 2024']);
  });

  it('C41.2 shows bars, summary, top module and most active actors of a segment with events', () => {
    render(<Timeline segments={[june]} />);

    const card = screen.getByTestId('narrativeSegment');
    expect(within(card).getByRole('img', { name: 'Activity' }).querySelectorAll('rect')).toHaveLength(6);
    expect(within(card).getByText('4 commits')).toBeInTheDocument();
    expect(within(card).getByText('2 issues opened')).toBeInTheDocument();
    expect(within(card).getByText('4 commits by Alice and Bob, mostly in src.')).toBeInTheDocument();
    expect(card).toHaveTextContent('Top module: src');
    expect(card).toHaveTextContent('Most active: Alice, Bob');
  });

  it('C41.3 scales the bars of all segments by the square root of the highest key figure of the timeline', () => {
    render(<Timeline segments={[june, august]} />);

    const [juneBars, augustBars] = screen.getAllByRole('img', { name: 'Activity' }).map((svg) => svg.querySelectorAll('rect'));
    expect(juneBars[0].getAttribute('height')).toBe('48');
    expect(Number(juneBars[2].getAttribute('height'))).toBeCloseTo(33.94, 2);
    expect(augustBars[0].getAttribute('height')).toBe('24');
    expect(juneBars[1].getAttribute('height')).toBe('0');
  });

  it('C41.4 keeps a segment without events as a muted card with its summary only', () => {
    render(<Timeline segments={[july]} />);

    const card = screen.getByTestId('narrativeSegment');
    expect(card).toHaveClass('opacity-60');
    expect(within(card).queryByRole('img', { name: 'Activity' })).toBeNull();
    expect(within(card).getByText('No activity.')).toBeInTheDocument();
    expect(card).not.toHaveTextContent('Top module');
    expect(card).not.toHaveTextContent('Most active');
  });

  it('C41.5 explains the bar colors in a legend with all six event types', () => {
    render(<Timeline segments={[june]} />);

    const legend = screen.getByRole('list', { name: 'Legend' });
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Commits', 'Merges', 'Issues opened', 'Issues closed', 'Builds succeeded', 'Builds failed']);
  });

  it('C41.6 opens the details of a segment with events on click and closes them on a second click', () => {
    render(<Timeline segments={[june, july, august]} />);
    expect(details()).toBeNull();

    fireEvent.click(cardOf('June 2024'));
    expect(cardOf('June 2024')).toHaveAttribute('aria-pressed', 'true');
    expect(within(details()!).getByRole('heading')).toHaveTextContent('June 2024');
    expect(within(details()!).getAllByTestId('narrativeEvent')).toHaveLength(2);

    fireEvent.click(cardOf('June 2024'));
    expect(details()).toBeNull();
    expect(cardOf('June 2024')).toHaveAttribute('aria-pressed', 'false');
  });

  it('C41.7 does not open details for a segment without events', () => {
    render(<Timeline segments={[june, july, august]} />);

    expect(cardOf('July 2024')).not.toHaveAttribute('role');
    fireEvent.click(cardOf('July 2024'));
    expect(details()).toBeNull();
  });

  it('C41.8 opens details with the keyboard and closes them with the close button', () => {
    render(<Timeline segments={[june, august]} />);

    fireEvent.keyDown(cardOf('August 2024'), { key: 'Enter' });
    expect(within(details()!).getByRole('heading')).toHaveTextContent('August 2024');

    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    expect(details()).toBeNull();
  });

  it('C41.9 follows a related entity into the segment that tells about it and highlights its events', () => {
    render(<Timeline segments={[june, july, august]} />);
    fireEvent.click(cardOf('August 2024'));

    fireEvent.click(within(details()!).getByRole('button', { name: 'Commit a1' }));

    expect(within(details()!).getByRole('heading')).toHaveTextContent('June 2024');
    const focused = within(details()!)
      .getAllByTestId('narrativeEvent')
      .map((item) => item.getAttribute('data-focused'));
    expect(focused).toEqual(['false', 'true']);
  });

  it('C41.10 stays in the selected segment if it tells about the followed entity and outlines all segments that do', () => {
    render(<Timeline segments={[june, july, august]} />);
    fireEvent.click(cardOf('June 2024'));

    fireEvent.click(within(details()!).getByRole('button', { name: 'Issue #1' }));

    expect(within(details()!).getByRole('heading')).toHaveTextContent('June 2024');
    expect(cardOf('June 2024').lastChild).toHaveClass('ring-2');
    expect(cardOf('July 2024').lastChild).not.toHaveClass('ring-2');
    expect(cardOf('August 2024').lastChild).toHaveClass('ring-2');
  });

  it('C41.11 closes the details when the reloaded narrative no longer has the selected segment', () => {
    const { rerender } = render(<Timeline segments={[june, august]} />);
    fireEvent.click(cardOf('June 2024'));

    rerender(<Timeline segments={[august]} />);

    expect(details()).toBeNull();
  });

  it('C41.12 narrows bars, actors and details to the chosen authors and says how many events are shown', () => {
    render(<Timeline segments={[june, july, august]} authors={onlyBob} />);

    expect(screen.getByText('Authors filtered')).toBeInTheDocument();
    const juneCard = cardOf('June 2024');
    expect(within(juneCard).getByText('1 issues opened')).toBeInTheDocument();
    expect(within(juneCard).getByText('0 commits')).toBeInTheDocument();
    expect(juneCard).toHaveTextContent('Whole segment: 4 commits by Alice and Bob, mostly in src.');
    expect(juneCard).toHaveTextContent('1 of 2 events shown.');
    expect(juneCard).toHaveTextContent('Most active: Bob');
    expect(juneCard).not.toHaveTextContent('Top module');

    fireEvent.click(juneCard);
    expect(within(details()!).getAllByTestId('narrativeEvent')).toHaveLength(1);
    expect(details()).toHaveTextContent('1 of 2 events shown.');
  });

  it('C41.13 mutes segments without matching events, keeps quiet ones as they are, and shows all again with all authors', () => {
    const { rerender } = render(<Timeline segments={[june, july, august]} authors={onlyBob} />);

    expect(cardOf('August 2024')).toHaveTextContent('No matching events.');
    expect(cardOf('August 2024')).not.toHaveAttribute('role');
    expect(cardOf('July 2024')).toHaveTextContent('No activity.');

    rerender(<Timeline segments={[june, july, august]} authors={null} />);
    expect(cardOf('August 2024')).toHaveTextContent('One issue closed.');
    expect(screen.queryByText(/events shown/)).toBeNull();
  });

  it('C41.14 hides the events of a type switched off in the legend', () => {
    render(<Timeline segments={[june, july, august]} />);

    fireEvent.click(within(screen.getByRole('list', { name: 'Legend' })).getByRole('button', { name: 'Issues closed' }));

    expect(cardOf('August 2024')).toHaveTextContent('No matching events.');
    expect(cardOf('June 2024')).toHaveTextContent('2 of 2 events shown.');
  });

  it('C41.15 closes the details when the authors chosen remove all events of the selected segment', () => {
    const { rerender } = render(<Timeline segments={[june, july, august]} />);
    fireEvent.click(cardOf('August 2024'));

    rerender(<Timeline segments={[june, july, august]} authors={onlyBob} />);

    expect(details()).toBeNull();
  });

  it('C41.16 shows the segments as filtered by the filter it is given and reports changes of it', () => {
    const onFilterChange = vi.fn();
    render(
      <NarrativeTimeline
        segments={[june, july, august]}
        filter={{ ...noFilter, types: allEventTypes.filter((type) => type !== 'ISSUE_OPENED') }}
        authors={null}
        onFilterChange={onFilterChange}
      />,
    );

    expect(cardOf('June 2024')).toHaveTextContent('1 of 2 events shown.');

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onFilterChange).toHaveBeenCalledWith(noFilter);
  });

  it('C41.17 keeps the authors chosen in the Authors tab when its own filters are reset', () => {
    render(<Timeline segments={[june, july, august]} authors={onlyBob} />);

    fireEvent.click(within(screen.getByRole('list', { name: 'Legend' })).getByRole('button', { name: 'Issues opened' }));
    expect(cardOf('June 2024')).toHaveTextContent('No matching events.');

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(cardOf('June 2024')).toHaveTextContent('1 of 2 events shown.');
    expect(cardOf('August 2024')).toHaveTextContent('No matching events.');
  });
});
