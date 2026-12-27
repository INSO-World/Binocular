import type { AuthorType } from '../../../../../../types/data/authorType.ts';

/** Same color as in the other visualizations. */
const OTHER_COLOR = '#555555';

/**
 * Returns the color of every contributor by git signature, as set in the author list of the dashboard:
 * - Merged authors get the color of their main author.
 * - All authors in the "Other" group share one color.
 * - Deselected authors get no color, so their files look like unchanged ones.
 */
export function getContributorColors(authorList: AuthorType[]): Map<string, string> {
  const colors = new Map<string, string>();
  for (const author of authorList) {
    if (!author.selected) {
      continue;
    }
    const mainAuthor = author.parent === -1 ? author : authorList.find((a) => a.id === author.parent);
    const isOther = !mainAuthor || mainAuthor.parent === 0;
    colors.set(author.user.gitSignature, isOther ? OTHER_COLOR : mainAuthor.color.main);
  }
  return colors;
}
