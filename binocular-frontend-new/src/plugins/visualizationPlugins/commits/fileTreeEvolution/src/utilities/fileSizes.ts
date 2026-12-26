import type { CommitFileChange, CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';

/**
 * Computes the size from the added and deleted lines. The line count only serves to recognize added files, where all lines are new.
 * It is not used as the size of changed files, because on parallel branches it would make the size jump back and forth.
 * A merge commit repeats the changes made on its branch, which are already counted. Only added and deleted files are taken from it.
 *
 * The result can differ from the real size, because the commits of parallel branches are applied one after the other.
 * `createExactSizeTracker` corrects this at every merge.
 */
export function getNewSize(oldSize: number, file: CommitFileChange, isMerge: boolean): number {
  const { additions, deletions } = file.stats;
  const isAdded = additions > 0 && deletions === 0 && additions === file.lineCount;
  if (isAdded) {
    // Not added to the old size: the same file can be added on two branches.
    return additions;
  }
  const isDeleted = additions === 0 && deletions >= oldSize;
  if (isMerge && !isDeleted) {
    return oldSize;
  }
  return Math.max(0, oldSize + additions - deletions);
}

/** Created anew by every change, so two branches contain the same version of a file if they refer to the same object. */
interface FileVersion {
  size: number;
}

/**
 * Tracks the exact file sizes on every branch. This is possible because the changes of a commit always refer to its first parent.
 *
 * Returns a function that has to be called for every commit, parents first. For a merge commit, it returns the exact sizes of all files
 * that differ between the merged branches, by path. This includes files the merge does not list, because it kept the version of the
 * first parent. For other commits, and if a part of the history is missing, it returns no sizes.
 */
export function createExactSizeTracker(commits: Pick<CommitWithFileChanges, 'parents'>[]) {
  const childrenLeft = new Map<string, number>();
  for (const parent of commits.flatMap((commit) => commit.parents ?? [])) {
    childrenLeft.set(parent, (childrenLeft.get(parent) ?? 0) + 1);
  }
  // Only contains commits with children that are still to come, i.e. one entry per open branch.
  const filesByCommit = new Map<string, Map<string, FileVersion>>();

  return (commit: Pick<CommitWithFileChanges, 'sha' | 'parents' | 'files'>): Map<string, number> => {
    const parents = commit.parents ?? [];
    const filesOfParents = parents.map((parent) => filesByCommit.get(parent)).filter((files) => files !== undefined);
    for (const parent of parents) {
      childrenLeft.set(parent, childrenLeft.get(parent)! - 1);
      if (childrenLeft.get(parent) === 0) {
        filesByCommit.delete(parent);
      }
    }
    if (filesOfParents.length < parents.length) {
      return new Map();
    }

    const [filesOfFirstParent = new Map<string, FileVersion>(), ...filesOfOthers] = filesOfParents;
    const mergedPaths = new Set<string>();
    for (const files of filesOfOthers) {
      for (const [path, version] of files) {
        if (filesOfFirstParent.get(path) !== version) {
          mergedPaths.add(path);
        }
      }
    }

    // The files of the parent can be reused, unless another branch starts there.
    const files = filesByCommit.has(parents[0]) ? new Map(filesOfFirstParent) : filesOfFirstParent;
    for (const file of commit.files.data) {
      const path = file.file.path;
      files.set(path, { size: getNewSize(files.get(path)?.size ?? 0, file, false) });
      if (filesOfOthers.length > 0) {
        mergedPaths.add(path);
      }
    }
    if (commit.sha && childrenLeft.has(commit.sha)) {
      filesByCommit.set(commit.sha, files);
    }
    return new Map([...mergedPaths].map((path) => [path, files.get(path)?.size ?? 0]));
  };
}
