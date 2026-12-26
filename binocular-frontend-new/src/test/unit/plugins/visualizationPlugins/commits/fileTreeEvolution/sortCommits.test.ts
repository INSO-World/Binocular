import { describe, it, expect } from 'vitest';
import { sortCommits } from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/utilities/sortCommits';

function commit(sha: string, date: string, parents: string[] = []) {
  return { sha, date, parents, files: { data: [] } };
}

const sortedShas = (commits: Parameters<typeof sortCommits>[0]) => sortCommits(commits).map((c) => c.sha);

describe('sortCommits', () => {
  it('sorts from oldest to newest', () => {
    expect(sortedShas([commit('c', '2020-03-01', ['b']), commit('b', '2020-02-01', ['a']), commit('a', '2020-01-01')])).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('puts parents first, even if they have a later date', () => {
    const commits = [
      commit('a', '2020-03-01'),
      commit('b', '2020-04-01', ['a']),
      commit('c', '2020-01-01', ['b']),
      commit('d', '2020-02-01'),
    ];

    expect(sortedShas(commits)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('puts parents first if the dates are equal', () => {
    expect(sortedShas([commit('b', '2020-01-01', ['a']), commit('a', '2020-01-01')])).toEqual(['a', 'b']);
  });

  it('puts both parents before a merge', () => {
    const merge = commit('merge', '2020-01-02', ['a', 'b']);

    expect(sortedShas([merge, commit('b', '2020-01-05'), commit('a', '2020-01-01')])).toEqual(['a', 'b', 'merge']);
  });

  it('ignores parents that are not loaded', () => {
    expect(sortedShas([commit('b', '2020-01-02', ['not loaded']), commit('a', '2020-01-01', ['b'])])).toEqual(['b', 'a']);
  });
});
