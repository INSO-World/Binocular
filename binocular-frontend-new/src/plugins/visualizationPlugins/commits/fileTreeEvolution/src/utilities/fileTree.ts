import type { CommitFileChange, CommitWithFileChanges } from '../../../../../interfaces/dataPluginInterfaces/dataPluginCommits';
import { createExactSizeTracker, getNewSize } from './fileSizes';

/**
 * A folder or file in the tree of one commit. The root only has `children`.
 * Nodes are shared between the trees of several commits, so they must not be modified.
 */
export interface FileTreeNode {
  name?: string;
  /** Path from the repository root, e.g. `src/chart/chart.tsx`. */
  fullPath?: string;
  /** Full paths of all parent folders, closest first. */
  parentPaths?: string[];
  /** Number of lines, see `getNewSize`. Only set for files, 0 for deleted files. */
  size?: number;
  /** Number of the contributor, starting at 1: for files the last one, for folders the one who created it. */
  contributor?: number;
  /** Index of the commit that created the node. */
  creationIteration?: number;
  /** Index of the commit the contributor color belongs to. The color fades out from there. */
  changeIteration?: number;
  children?: FileTreeNode[];
}

/**
 * Builds one complete file tree per commit and numbers the contributors in the order of their first commit.
 * The commits have to be sorted from oldest to newest, parents first (`sortCommits`).
 *
 * Commits of parallel branches are applied one after the other, so the sizes can be inaccurate while branches are open.
 * Every merge sets the exact sizes of the merged files, so they are correct again once everything is merged.
 */
export function buildFileTreeHistory(commits: Pick<CommitWithFileChanges, 'sha' | 'signature' | 'files' | 'parents'>[]) {
  const fileTreeHistory: FileTreeNode[] = [];
  const contributors = new Map<string, number>();
  const getExactSizes = createExactSizeTracker(commits);
  let fileTree: FileTreeNode = {};
  for (let i = 0; i < commits.length; i++) {
    const commit = commits[i];
    if (!contributors.has(commit.signature!)) {
      contributors.set(commit.signature!, contributors.size + 1);
    }
    fileTree = applyCommit(fileTree, commit, i, contributors.get(commit.signature!)!, getExactSizes(commit));
    fileTreeHistory.push(fileTree);
  }
  return { fileTreeHistory, contributors };
}

/**
 * Returns the file tree after a commit. Only the changed files and their folders are copied.
 * All others are shared with the given tree, which is not modified.
 */
export function applyCommit(
  fileTree: FileTreeNode,
  commit: Pick<CommitWithFileChanges, 'files' | 'parents'>,
  commitIndex: number,
  contributor: number,
  exactSizes = new Map<string, number>(),
): FileTreeNode {
  const copies = new Set<FileTreeNode>();
  fileTree = copyNode(fileTree, copies);
  const isMerge = (commit.parents ?? []).length > 1;
  for (const file of commit.files.data) {
    const path = file.file.path.split('/');
    modifyFile(fileTree, path, file, isMerge, commitIndex, contributor, copies);
  }
  for (const [path, size] of exactSizes) {
    let node: FileTreeNode | undefined = fileTree;
    for (const name of path.split('/')) {
      node = node && getEditableChild(node, name, copies);
    }
    if (node) {
      node.size = size;
    }
  }
  return fileTree;
}

/** The copy has its own list of children, but the children themselves are still shared. */
function copyNode(node: FileTreeNode, copies: Set<FileTreeNode>): FileTreeNode {
  const copy = node.children ? { ...node, children: [...node.children] } : { ...node };
  copies.add(copy);
  return copy;
}

/** Returns a child that may be modified. If it is still shared with the previous tree, it is replaced by a copy first. */
function getEditableChild(parent: FileTreeNode, name: string, copies: Set<FileTreeNode>): FileTreeNode | undefined {
  const index = parent.children?.findIndex((child) => child.name === name) ?? -1;
  if (index === -1) {
    return undefined;
  }
  const child = parent.children![index];
  if (copies.has(child)) {
    return child;
  }
  return (parent.children![index] = copyNode(child, copies));
}

function modifyFile(
  fileTree: FileTreeNode,
  path: string[],
  file: CommitFileChange,
  isMerge: boolean,
  commitIndex: number,
  contributor: number,
  copies: Set<FileTreeNode>,
  prevPath = '',
  parentPaths: string[] = [],
) {
  if (path.length === 0) {
    fileTree.size = getNewSize(fileTree.size ?? 0, file, isMerge);
    // A merge lists all changes of its branch again, but they were not made by the person merging.
    if (!isMerge) {
      fileTree.contributor = contributor;
      fileTree.changeIteration = commitIndex;
    }
  } else {
    const fullPath = !prevPath ? path[0] : prevPath + '/' + path[0];
    let currentNode = getEditableChild(fileTree, path[0], copies);
    if (!currentNode) {
      currentNode = {
        name: path[0],
        creationIteration: commitIndex,
        fullPath: fullPath,
        parentPaths: parentPaths,
        contributor: contributor,
        changeIteration: commitIndex,
      };
      copies.add(currentNode);
      fileTree.children ??= [];
      fileTree.children.push(currentNode);
    }
    modifyFile(currentNode, path.slice(1), file, isMerge, commitIndex, contributor, copies, fullPath, [fullPath, ...parentPaths]);
  }
}
