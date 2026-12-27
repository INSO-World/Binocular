import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import FileTreeEvolution from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/chart/chart';
import { buildFileTreeHistory } from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/utilities/fileTree';

const MS_PER_COMMIT = 500;

function commit(message: string, paths: string[]) {
  const data = paths.map((path) => ({ file: { path }, lineCount: 10, stats: { additions: 10, deletions: 0 } }));
  return { date: '2020-01-01', signature: 'alice', message, files: { data } };
}

function renderChart(commits = [commit('first', ['a.ts']), commit('second', ['src/b.ts']), commit('third', ['src/c.ts'])]) {
  return render(<FileTreeEvolution fileTreeHistory={buildFileTreeHistory(commits)} commits={commits} contributorColors={new Map()} />);
}

function waitForCommits(count: number) {
  for (let i = 0; i < count; i++) {
    act(() => vi.advanceTimersByTime(MS_PER_COMMIT));
  }
}

const countArcs = (container: HTMLElement) => container.querySelectorAll('path.fileArc').length;

describe('FileTreeEvolution', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the first commit at the start', () => {
    const { container } = renderChart();

    expect(screen.getByText('Commits: 1 / 3')).toBeInTheDocument();
    expect(screen.getByText('first')).toBeInTheDocument();
    // the root and a.ts
    expect(countArcs(container)).toBe(2);
  });

  it('shows the commit selected with the slider', () => {
    const { container } = renderChart();
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2' } });

    expect(screen.getByText('Commits: 3 / 3')).toBeInTheDocument();
    expect(screen.getByText('third')).toBeInTheDocument();
    expect(countArcs(container)).toBe(5);
  });

  it('plays the commits one by one and stops at the last one', () => {
    renderChart();
    fireEvent.click(screen.getByTitle('Play'));

    waitForCommits(1);
    expect(screen.getByText('Commits: 2 / 3')).toBeInTheDocument();
    waitForCommits(5);
    expect(screen.getByText('Commits: 3 / 3')).toBeInTheDocument();
    expect(screen.getByTitle('Play')).toBeInTheDocument();
  });

  it('pauses when the slider is moved', () => {
    renderChart();
    fireEvent.click(screen.getByTitle('Play'));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } });
    waitForCommits(5);

    expect(screen.getByText('Commits: 2 / 3')).toBeInTheDocument();
  });

  it('shows the path of the file under the mouse', () => {
    const { container } = renderChart();
    fireEvent.mouseOver(container.querySelectorAll('path.fileArc')[1]);

    expect(screen.getByText('a.ts')).toBeInTheDocument();
  });

  it('can start with a commit without files', () => {
    const { container } = renderChart([commit('empty', []), commit('second', ['a.ts'])]);

    expect(screen.getByText('Commits: 1 / 2')).toBeInTheDocument();
    expect(countArcs(container)).toBe(1);
  });
});
