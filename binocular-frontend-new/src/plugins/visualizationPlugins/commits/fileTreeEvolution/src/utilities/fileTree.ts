import type { CommitFileChange, CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';

/**
 * A folder or file in the tree of one commit. The root only has `children` and `childIndexMap`.
 */
export interface FileTreeNode {
  name?: string;
  /** Path from the repository root, e.g. `src/chart/chart.tsx`. */
  fullPath?: string;
  /** Full paths of all parent folders, closest first. */
  parentPaths?: string[];
  /** Number of lines, see `getNewSize`. Only set for files, 0 for deleted files. */
  size?: number;
  /** Number of the contributor, starting at 1. */
  contributor?: number;
  /** Index of the commit that created the node. */
  creationIteration?: number;
  /** Index of the commit the contributor color belongs to. The color fades out from there. */
  changeIteration?: number;
  children?: FileTreeNode[];
  /** Position of each child in `children`, by name. */
  childIndexMap?: Record<string, number>;
}

/**
 * Builds one complete file tree per commit and numbers the contributors in the order of their first commit.
 * The commits have to be sorted from oldest to newest.
 */
export function buildFileTreeHistory(commits: Pick<CommitWithFileChanges, 'signature' | 'files' | 'parents'>[]) {
  const fileTreeHistory: FileTreeNode[] = [];
  const contributors = new Map<string, number>();
  let fileTree: FileTreeNode = {};
  for (let i = 0; i < commits.length; i++) {
    const commit = commits[i];
    if (!contributors.has(commit.signature!)) {
      contributors.set(commit.signature!, contributors.size + 1);
    }
    fileTree = applyCommit(fileTree, commit, i, contributors.get(commit.signature!)!);
    fileTreeHistory.push(fileTree);
  }
  return { fileTreeHistory, contributors };
}

export function applyCommit(
  fileTree: FileTreeNode,
  commit: Pick<CommitWithFileChanges, 'files' | 'parents'>,
  commitIndex: number,
  contributor: number,
): FileTreeNode {
  fileTree = structuredClone(fileTree);
  const isMerge = (commit.parents ?? []).length > 1;
  for (const file of commit.files.data) {
    const path = file.file.path.split('/');
    modifyFile(fileTree, path, file, isMerge, commitIndex, contributor);
  }
  return fileTree;
}

function modifyFile(
  fileTree: FileTreeNode,
  path: string[],
  file: CommitFileChange,
  isMerge: boolean,
  commitIndex: number,
  contributor: number,
  prevPath = '',
  parentPaths: string[] = [],
) {
  if (path.length === 0) {
    fileTree.size = getNewSize(fileTree.size ?? 0, file, isMerge);
  } else {
    const fullPath = !prevPath ? path[0] : prevPath + '/' + path[0];
    if (!fileTree.children || !fileTree.childIndexMap) {
      fileTree.children = [];
      fileTree.childIndexMap = {};
    }
    if (fileTree.childIndexMap[path[0]] == null) {
      fileTree.children.push({
        name: path[0],
        creationIteration: commitIndex,
        fullPath: fullPath,
        parentPaths: parentPaths,
        contributor: contributor,
        changeIteration: commitIndex,
      });
      fileTree.childIndexMap[path[0]] = fileTree.children.length - 1;
    }
    const currentNode = fileTree.children[fileTree.childIndexMap[path[0]]];
    // Add those two lines to highlight changes on directory level already, instead of file level only.
    // currentNode.contributor = contributor;
    // currentNode.changeIteration = commitIndex;
    modifyFile(currentNode, path.slice(1), file, isMerge, commitIndex, contributor, fullPath, [fullPath, ...parentPaths]);
  }
}

/**
 * Computes the size from the added and deleted lines. The line count only serves to recognize added files, where all lines are new.
 * It is not used as the size of changed files, because on parallel branches it would make the size jump back and forth.
 * A merge commit repeats the changes made on its branch, which are already counted. Only added and deleted files are taken from it.
 *
 * The result can differ from the real size, because the commits of parallel branches are applied one after the other.
 */
function getNewSize(oldSize: number, file: CommitFileChange, isMerge: boolean): number {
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
