// Separate from chart.test.tsx: colors are animated by D3, which does not work anymore after a test has replaced the timers.
import { describe, it, expect } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import FileTreeEvolution from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/chart/chart';
import { buildFileTreeHistory } from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/utilities/fileTree';

const files = { data: [{ file: { path: 'a.ts' }, lineCount: 10, stats: { additions: 10, deletions: 0 } }] };
const commits = [{ date: '2020-01-01', signature: 'alice', message: 'first', files }];
const history = buildFileTreeHistory(commits);

function createChart(contributorColors: Map<string, string>) {
  return <FileTreeEvolution fileTreeHistory={history} commits={commits} contributorColors={contributorColors} />;
}

/** Color of a.ts. The first arc is the root. */
const getColor = (container: HTMLElement) => container.querySelectorAll('path.fileArc')[1].getAttribute('fill');

describe('colors of FileTreeEvolution', () => {
  it('shows a changed file in the color of its contributor', async () => {
    const { container } = render(createChart(new Map([['alice', '#ff0000']])));

    await waitFor(() => expect(getColor(container)).toBe('rgb(255, 0, 0)'));
  });

  it('applies changed colors immediately', async () => {
    const { container, rerender } = render(createChart(new Map([['alice', '#ff0000']])));
    await waitFor(() => expect(getColor(container)).toBe('rgb(255, 0, 0)'));

    rerender(createChart(new Map([['alice', '#00ff00']])));

    expect(getColor(container)).toBe('rgb(0, 255, 0)');
  });

  it('shows changes by contributors without a color like unchanged files', async () => {
    const { container } = render(createChart(new Map()));

    // the middle of the grey scale, because the file fills the whole circle
    await waitFor(() => expect(getColor(container)).toBe('rgb(196, 196, 196)'));
  });
});
