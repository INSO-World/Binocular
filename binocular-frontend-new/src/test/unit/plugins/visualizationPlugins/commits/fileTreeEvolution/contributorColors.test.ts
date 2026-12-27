import { describe, it, expect } from 'vitest';
import type { AuthorType } from '../../../../../../types/data/authorType';
import { getContributorColors } from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/utilities/contributorColors';

const MAIN_AUTHOR = -1;
const OTHER_GROUP = 0;

function author(id: number, name: string, color: string, parent = MAIN_AUTHOR, selected = true): AuthorType {
  return {
    id,
    parent,
    selected,
    color: { main: color, secondary: color + '55' },
    user: { id: `${id}`, gitSignature: name, account: null },
  };
}

describe('getContributorColors', () => {
  it('uses the colors of the author list', () => {
    const colors = getContributorColors([author(1, 'alice', '#ff0000'), author(2, 'bob', '#00ff00')]);

    expect(Object.fromEntries(colors)).toEqual({ alice: '#ff0000', bob: '#00ff00' });
  });

  it('gives merged authors the color of their main author', () => {
    const colors = getContributorColors([author(1, 'alice-work', '#0000ff', 2), author(2, 'alice', '#ff0000')]);

    expect(Object.fromEntries(colors)).toEqual({ 'alice-work': '#ff0000', alice: '#ff0000' });
  });

  it('gives all authors in the "Other" group the same color, including authors merged with them', () => {
    const colors = getContributorColors([
      author(1, 'alice', '#ff0000', OTHER_GROUP),
      author(2, 'bob', '#00ff00', OTHER_GROUP),
      author(3, 'bob-work', '#0000ff', 2),
    ]);

    expect(Object.fromEntries(colors)).toEqual({ alice: '#555555', bob: '#555555', 'bob-work': '#555555' });
  });

  it('gives deselected authors no color', () => {
    const colors = getContributorColors([
      author(1, 'alice', '#ff0000', MAIN_AUTHOR, false),
      author(2, 'bob', '#00ff00', OTHER_GROUP, false),
    ]);

    expect(colors.size).toBe(0);
  });
});
