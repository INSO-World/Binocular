import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { NarrativeFilterBar } from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/chart/narrativeFilterBar.tsx';
import {
  allEventTypes,
  type NarrativeFilter,
  noFilter,
} from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/utilities/filter.ts';

const persons = [
  { value: 'Alice', count: 12 },
  { value: 'bob', count: 3 },
];
const modules = [
  { value: 'docs', count: 2 },
  { value: 'src', count: 13 },
];

function renderBar(filter: NarrativeFilter = noFilter) {
  const onChange = vi.fn();
  render(<NarrativeFilterBar filter={filter} persons={persons} modules={modules} onChange={onChange} />);
  return onChange;
}

describe('NarrativeFilterBar', () => {
  it('C43.1 switches event types through the legend', () => {
    const onChange = renderBar({ ...noFilter, types: allEventTypes.filter((type) => type !== 'MERGE') });

    const legend = screen.getByRole('list', { name: 'Legend' });
    expect(within(legend).getByRole('button', { name: 'Commits' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(legend).getByRole('button', { name: 'Merges' })).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(within(legend).getByRole('button', { name: 'Commits' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ types: ['ISSUE_OPENED', 'ISSUE_CLOSED', 'BUILD_SUCCEEDED', 'BUILD_FAILED'] }),
    );

    fireEvent.click(within(legend).getByRole('button', { name: 'Merges' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ types: [...allEventTypes.filter((type) => type !== 'MERGE'), 'MERGE'] }),
    );
  });

  it('C43.2 lists persons and modules with their number of events', () => {
    renderBar();

    const personList = screen.getByRole('list', { name: 'Persons' });
    expect(
      within(personList)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Alice12', 'bob3']);
    expect(within(screen.getByRole('list', { name: 'Modules' })).getAllByRole('checkbox')).toHaveLength(2);
  });

  it('C43.3 adds and removes persons and modules with their checkboxes', () => {
    const onChange = renderBar({ ...noFilter, persons: ['Alice'] });

    const personList = screen.getByRole('list', { name: 'Persons' });
    expect(within(personList).getByLabelText(/Alice/)).toBeChecked();

    fireEvent.click(within(personList).getByLabelText(/bob/));
    expect(onChange).toHaveBeenLastCalledWith({ ...noFilter, persons: ['Alice', 'bob'] });

    fireEvent.click(within(personList).getByLabelText(/Alice/));
    expect(onChange).toHaveBeenLastCalledWith({ ...noFilter, persons: [] });

    fireEvent.click(within(screen.getByRole('list', { name: 'Modules' })).getByLabelText(/docs/));
    expect(onChange).toHaveBeenLastCalledWith({ ...noFilter, persons: ['Alice'], modules: ['docs'] });
  });

  it('C43.4 shows how many persons and modules are chosen', () => {
    renderBar({ ...noFilter, persons: ['Alice', 'bob'] });

    expect(screen.getByRole('button', { name: 'Persons (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modules' })).toBeInTheDocument();
  });

  it('C43.5 offers a reset only while a filter is active', () => {
    renderBar();
    expect(screen.queryByRole('button', { name: 'Reset filters' })).toBeNull();
  });

  it('C43.6 resets all filters at once', () => {
    const onChange = renderBar({ types: ['COMMIT'], persons: ['Alice'], modules: ['src'] });

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onChange).toHaveBeenCalledWith(noFilter);
  });
});
