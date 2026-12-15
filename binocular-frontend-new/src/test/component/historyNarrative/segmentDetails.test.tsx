import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeSegment,
} from '../../../plugins/interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import { SegmentDetails } from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/chart/segmentDetails.tsx';

const commit: DataPluginNarrativeEvent = {
  id: 'COMMIT:a1b2c3d4e5f6',
  type: 'COMMIT',
  source: 'VCS',
  entityKey: 'VCS:a1b2c3d4e5f6',
  timestamp: '2024-06-03T09:00:00.000Z',
  title: 'Fix parser',
  actor: 'Alice',
  actorId: 'Alice <alice@example.com>',
  modules: ['src', 'test'],
  relatedEntityKeys: ['ITS:1', 'CI:9'],
  webUrl: 'https://example.com/commit/a1b2c3d4e5f6',
};
const buildFailed: DataPluginNarrativeEvent = {
  id: 'BUILD_FAILED:7',
  type: 'BUILD_FAILED',
  source: 'CI',
  entityKey: 'CI:7',
  timestamp: '2024-06-04T14:05:00.000Z',
  title: 'CI',
  actor: null,
  actorId: null,
  modules: [],
  relatedEntityKeys: [],
  webUrl: null,
};
const june: DataPluginNarrativeSegment = {
  granularity: 'MONTH',
  start: '2024-06-01T00:00:00.000Z',
  end: '2024-07-01T00:00:00.000Z',
  summary: 'One commit by Alice, one failed build.',
  topModule: 'src',
  actors: ['Alice'],
  commitCount: 1,
  mergeCount: 0,
  issuesOpened: 0,
  issuesClosed: 0,
  buildsSucceeded: 0,
  buildsFailed: 1,
  events: [commit, buildFailed],
};

function renderDetails(focusedEntityKey: string | null = null, totalEventCount = 2) {
  const onFollow = vi.fn();
  const onClose = vi.fn();
  render(
    <SegmentDetails
      segment={june}
      totalEventCount={totalEventCount}
      knownEntityKeys={new Set(['VCS:a1b2c3d4e5f6', 'CI:7', 'ITS:1'])}
      focusedEntityKey={focusedEntityKey}
      onFollow={onFollow}
      onClose={onClose}
    />,
  );
  return { onFollow, onClose, events: screen.getAllByTestId('narrativeEvent') };
}

describe('SegmentDetails', () => {
  it('C42.1 shows the period and summary of the segment and its events in chronological order', () => {
    const { events } = renderDetails();

    expect(screen.getByRole('heading')).toHaveTextContent('June 2024');
    expect(screen.getByText('One commit by Alice, one failed build.')).toBeInTheDocument();
    expect(events[0]).toHaveTextContent('Commit');
    expect(events[0]).toHaveTextContent('a1b2c3d');
    expect(events[0]).toHaveTextContent('3 Jun 2024, 09:00');
    expect(events[0]).toHaveTextContent('Alice · src, test');
    expect(events[1]).toHaveTextContent('Build failed');
    expect(events[1]).toHaveTextContent('#7');
    expect(events[1]).toHaveTextContent('Unknown');
  });

  it('C42.2 links the title to the event on its platform if there is a URL', () => {
    const { events } = renderDetails();

    const link = within(events[0]).getByRole('link', { name: 'Fix parser' });
    expect(link).toHaveAttribute('href', 'https://example.com/commit/a1b2c3d4e5f6');
    expect(link).toHaveAttribute('target', '_blank');
    expect(within(events[1]).queryByRole('link')).toBeNull();
    expect(events[1]).toHaveTextContent('CI');
  });

  it('C42.3 lets only related entities that are part of the filtered narrative be followed', () => {
    const { events, onFollow } = renderDetails();

    fireEvent.click(within(events[0]).getByRole('button', { name: 'Issue #1' }));
    expect(onFollow).toHaveBeenCalledWith('ITS:1');

    expect(within(events[0]).queryByRole('button', { name: 'Build #9' })).toBeNull();
    expect(within(events[0]).getByText('Build #9')).toHaveAttribute('title', 'Not in the selected period or filter');
    expect(events[1]).not.toHaveTextContent('Related');
  });

  it('C42.4 highlights the events about the followed entity', () => {
    const { events } = renderDetails('CI:7');

    expect(events[0]).toHaveAttribute('data-focused', 'false');
    expect(events[1]).toHaveAttribute('data-focused', 'true');
  });

  it('C42.5 asks to be closed by the close button', () => {
    const { onClose } = renderDetails();

    fireEvent.click(screen.getByRole('button', { name: 'Close details' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('C42.6 says how many events of the segment the filter shows, and nothing without filtered events', () => {
    renderDetails(null, 7);
    expect(screen.getByText('2 of 7 events shown.')).toBeInTheDocument();
  });

  it('C42.7 does not mention shown events if the filter hides none', () => {
    renderDetails();
    expect(screen.queryByText(/events shown/)).toBeNull();
  });
});
