import type { CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';

/**
 * Sorts commits from oldest to newest, but never puts a commit before one of its parents.
 * The date alone is not enough: it is set by the author's computer and is kept when commits are rebased.
 */
export function sortCommits(commits: CommitWithFileChanges[]): CommitWithFileChanges[] {
  const commitsBySha = new Map(commits.map((commit) => [commit.sha, commit]));
  // A Set keeps the order in which the commits are added.
  const sorted = new Set<CommitWithFileChanges>();
  const byDate = [...commits].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  for (const commit of byDate) {
    const waiting = [commit];
    while (waiting.length > 0) {
      const next = waiting[waiting.length - 1];
      const missingParents = (next.parents ?? [])
        .map((sha) => commitsBySha.get(sha))
        .filter((parent) => parent !== undefined && !sorted.has(parent)) as CommitWithFileChanges[];
      if (missingParents.length > 0) {
        waiting.push(...missingParents);
      } else {
        sorted.add(next);
        waiting.pop();
      }
    }
  }
  return [...sorted];
}
