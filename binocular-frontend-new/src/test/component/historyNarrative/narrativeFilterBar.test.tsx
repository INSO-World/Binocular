import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { NarrativeFilterBar } from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/chart/narrativeFilterBar.tsx';
import {
  allEventTypes,
  type NarrativeFilter,
  noFilter,
} from '../../../plugins/visualizationPlugins/narrative/historyNarrative/src/utilities/filter.ts';

const modules = [
  { value: 'docs', count: 2 },
  { value: 'src', count: 13 },
];

function renderBar(filter: NarrativeFilter = noFilter, authorsFiltered = false) {
  const onChange = vi.fn();
  render(<NarrativeFilterBar filter={filter} authorsFiltered={authorsFiltered} modules={modules} onChange={onChange} />);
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

  it('C43.2 lists modules with their number of events and has no person filter of its own', () => {
    renderBar();

    expect(
      within(screen.getByRole('list', { name: 'Modules' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['docs2', 'src13']);
    expect(screen.queryByRole('button', { name: /Persons/ })).toBeNull();
  });

  it('C43.3 adds and removes modules with their checkboxes', () => {
    const onChange = renderBar({ ...noFilter, modules: ['docs'] });

    const moduleList = screen.getByRole('list', { name: 'Modules' });
    expect(within(moduleList).getByLabelText(/docs/)).toBeChecked();

    fireEvent.click(within(moduleList).getByLabelText(/src/));
    expect(onChange).toHaveBeenLastCalledWith({ ...noFilter, modules: ['docs', 'src'] });

    fireEvent.click(within(moduleList).getByLabelText(/docs/));
    expect(onChange).toHaveBeenLastCalledWith({ ...noFilter, modules: [] });
  });

  it('C43.4 shows how many modules are chosen', () => {
    renderBar({ ...noFilter, modules: ['docs', 'src'] });

    expect(screen.getByRole('button', { name: 'Modules (2)' })).toBeInTheDocument();
  });

  it('C43.5 offers a reset only while a filter of its own is active', () => {
    renderBar(noFilter, true);
    expect(screen.queryByRole('button', { name: 'Reset filters' })).toBeNull();
  });

  it('C43.6 resets all filters at once', () => {
    const onChange = renderBar({ types: ['COMMIT'], modules: ['src'] });

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onChange).toHaveBeenCalledWith(noFilter);
  });

  it('C43.7 says when the authors chosen in the Authors tab narrow down the events', () => {
    renderBar(noFilter, true);
    expect(screen.getByText('Authors filtered')).toBeInTheDocument();
  });

  it('C43.8 says nothing about authors while all of them are shown', () => {
    renderBar();
    expect(screen.queryByText('Authors filtered')).toBeNull();
  });
});
