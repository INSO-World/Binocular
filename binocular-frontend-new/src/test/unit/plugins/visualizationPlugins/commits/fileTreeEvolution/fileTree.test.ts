import { describe, it, expect } from 'vitest';
import {
  applyCommit,
  buildFileTreeHistory,
} from '../../../../../../plugins/visualizationPlugins/commits/fileTreeEvolution/src/utilities/fileTree';

const ALICE = 1;
const BOB = 2;

interface TreeNode {
  name?: string;
  fullPath?: string;
  size?: number;
  contributor?: number;
  changeIteration?: number;
  children?: TreeNode[];
}

/**
 * Creates a commit from the changed paths: a number is the line count of an added file, a pair the added and deleted lines
 * of a changed or deleted file. As in the Binocular backend, `lineCount` is only set for added files.
 */
function commit(changes: Record<string, number | [additions: number, deletions: number]>, parents = ['parent']) {
  return {
    parents,
    files: {
      data: Object.entries(changes).map(([path, change]) => {
        const [additions, deletions] = typeof change === 'number' ? [change, 0] : change;
        return { file: { path }, lineCount: typeof change === 'number' ? change : 0, stats: { additions, deletions } };
      }),
    },
  };
}

function mergeCommit(changes: Parameters<typeof commit>[0]) {
  return commit(changes, ['main', 'branch']);
}

function findNode(tree: TreeNode, path: string): TreeNode | undefined {
  let node: TreeNode | undefined = tree;
  for (const name of path.split('/')) {
    node = node?.children?.find((child) => child.name === name);
  }
  return node;
}

function childNames(node: TreeNode | undefined) {
  return node?.children?.map((child) => child.name);
}

describe('applyCommit', () => {
  describe('new files and folders', () => {
    it('creates a node for every folder on the path and for the file', () => {
      const tree = applyCommit({}, commit({ 'src/chart/chart.ts': 10 }), 0, ALICE);

      expect(childNames(tree)).toEqual(['src']);
      expect(findNode(tree, 'src')).toMatchObject({ name: 'src', fullPath: 'src', parentPaths: [] });
      expect(findNode(tree, 'src/chart')).toMatchObject({ name: 'chart', fullPath: 'src/chart', parentPaths: ['src'] });
      expect(findNode(tree, 'src/chart/chart.ts')).toMatchObject({
        name: 'chart.ts',
        fullPath: 'src/chart/chart.ts',
        // closest folder first: the chart searches for the position of a new arc in this order
        parentPaths: ['src/chart', 'src'],
        size: 10,
      });
    });

    it('sets a size on files only', () => {
      const tree = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);

      expect(findNode(tree, 'src/a.ts')?.size).toBe(10);
      expect(findNode(tree, 'src')?.size).toBeUndefined();
      expect(findNode(tree, 'src/a.ts')?.children).toBeUndefined();
    });

    it('puts files of the same folder under one node', () => {
      const tree = applyCommit({}, commit({ 'src/a.ts': 10, 'src/b.ts': 20 }), 0, ALICE);

      expect(childNames(tree)).toEqual(['src']);
      expect(childNames(findNode(tree, 'src'))).toEqual(['a.ts', 'b.ts']);
    });

    it('keeps files with the same name in different folders apart', () => {
      const tree = applyCommit({}, commit({ 'a/index.ts': 1, 'b/index.ts': 2, 'index.ts': 3 }), 0, ALICE);

      expect(findNode(tree, 'a/index.ts')?.size).toBe(1);
      expect(findNode(tree, 'b/index.ts')?.size).toBe(2);
      expect(findNode(tree, 'index.ts')?.size).toBe(3);
    });

    it('supports names that every JavaScript object has as a property', () => {
      const tree = applyCommit({}, commit({ constructor: 1, 'toString/valueOf.ts': 2 }), 0, ALICE);

      expect(findNode(tree, 'constructor')?.size).toBe(1);
      expect(findNode(tree, 'toString/valueOf.ts')?.size).toBe(2);
    });

    it('appends new nodes after the existing ones', () => {
      // The chart connects arcs of two commits by their position, so existing nodes must not change their order.
      const first = applyCommit({}, commit({ 'src/m.ts': 1, 'src/z.ts': 1 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/a.ts': 1, 'README.md': 1 }), 1, ALICE);

      expect(childNames(second)).toEqual(['src', 'README.md']);
      expect(childNames(findNode(second, 'src'))).toEqual(['m.ts', 'z.ts', 'a.ts']);
    });
  });

  describe('changed files', () => {
    it('updates the size of a changed file and keeps all others', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10, 'src/b.ts': 20, 'README.md': 5 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/a.ts': [7, 2] }), 1, ALICE);

      expect(findNode(second, 'src/a.ts')?.size).toBe(15);
      expect(findNode(second, 'src/b.ts')?.size).toBe(20);
      expect(findNode(second, 'README.md')?.size).toBe(5);
    });

    it('ignores the line count of a changed file', () => {
      // On parallel branches, the line count of a file belongs to its branch. Using it would make the size jump back and forth.
      const first = applyCommit({}, commit({ 'a.ts': 10 }), 0, ALICE);
      const change = { file: { path: 'a.ts' }, lineCount: 99, stats: { additions: 7, deletions: 2 } };
      const second = applyCommit(first, { files: { data: [change] } }, 1, ALICE);

      expect(findNode(second, 'a.ts')?.size).toBe(15);
    });

    it('does not count a file twice that is added on two branches', () => {
      const first = applyCommit({}, commit({ 'a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'a.ts': 12 }), 1, BOB);

      expect(findNode(second, 'a.ts')?.size).toBe(12);
    });

    it('works without line counts', () => {
      const change = (additions: number, deletions: number) => ({
        files: { data: [{ file: { path: 'a.ts' }, stats: { additions, deletions } }] },
      });
      const first = applyCommit({}, change(10, 0), 0, ALICE);
      const second = applyCommit(first, change(7, 2), 1, ALICE);

      expect(findNode(first, 'a.ts')?.size).toBe(10);
      expect(findNode(second, 'a.ts')?.size).toBe(15);
    });

    it('keeps the size if no lines are reported as changed', () => {
      // e.g. a changed image
      const first = applyCommit({}, commit({ 'logo.png': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'logo.png': [0, 0] }), 1, ALICE);

      expect(findNode(second, 'logo.png')?.size).toBe(10);
    });

    it('never makes a file smaller than 0 lines', () => {
      const first = applyCommit({}, commit({ 'a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'a.ts': [0, 12] }), 1, ALICE);

      expect(findNode(second, 'a.ts')?.size).toBe(0);
    });

    it('returns an equal tree for a commit without files', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);

      expect(applyCommit(first, commit({}), 1, BOB)).toEqual(first);
    });

    it('does not modify the tree of the previous commit', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10, 'src/b.ts': 20 }), 0, ALICE);
      const copyOfFirst = structuredClone(first);

      applyCommit(first, commit({ 'src/a.ts': [89, 0], 'src/b.ts': [0, 20], 'src/new/c.ts': 1, 'README.md': 1 }), 1, BOB);

      expect(first).toEqual(copyOfFirst);
    });
  });

  describe('shared nodes', () => {
    const first = applyCommit({}, commit({ 'src/chart/a.ts': 10, 'src/chart/b.ts': 20, 'src/saga/c.ts': 5, 'docs/d.md': 5 }), 0, ALICE);

    it('shares unchanged files and folders with the tree of the previous commit', () => {
      // Without this, a long history needs several GB of memory.
      const second = applyCommit(first, commit({ 'src/chart/a.ts': [5, 0] }), 1, ALICE);

      expect(findNode(second, 'docs')).toBe(findNode(first, 'docs'));
      expect(findNode(second, 'src/saga')).toBe(findNode(first, 'src/saga'));
      expect(findNode(second, 'src/chart/b.ts')).toBe(findNode(first, 'src/chart/b.ts'));
    });

    it('copies the changed file and its folders', () => {
      const second = applyCommit(first, commit({ 'src/chart/a.ts': [5, 0] }), 1, ALICE);

      for (const path of ['src', 'src/chart', 'src/chart/a.ts']) {
        expect(findNode(second, path)).not.toBe(findNode(first, path));
      }
      expect(findNode(first, 'src/chart/a.ts')?.size).toBe(10);
    });

    it('does not modify the tree of the previous commit when a merge sets exact sizes', () => {
      const copyOfFirst = structuredClone(first);
      const second = applyCommit(first, mergeCommit({}), 1, ALICE, new Map([['src/chart/a.ts', 12]]));

      expect(findNode(second, 'src/chart/a.ts')?.size).toBe(12);
      expect(first).toEqual(copyOfFirst);
    });
  });

  describe('deleted files', () => {
    it('keeps the node of a deleted file with size 0', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10, 'src/b.ts': 20 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/a.ts': [0, 10] }), 1, BOB);

      expect(childNames(findNode(second, 'src'))).toEqual(['a.ts', 'b.ts']);
      expect(findNode(second, 'src/a.ts')?.size).toBe(0);
    });

    it('reuses the node when a deleted file is added again', () => {
      const first = applyCommit({}, commit({ 'a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'a.ts': [0, 10] }), 1, BOB);
      const third = applyCommit(second, commit({ 'a.ts': 30 }), 2, BOB);

      expect(childNames(third)).toEqual(['a.ts']);
      expect(findNode(third, 'a.ts')?.size).toBe(30);
    });
  });

  describe('merge commits', () => {
    const beforeMerge = applyCommit({}, commit({ 'a.ts': 10, 'b.ts': 20 }), 0, ALICE);

    it('does not count changes again that were already made on the branch', () => {
      const onBranch = applyCommit(beforeMerge, commit({ 'a.ts': [5, 0], 'b.ts': [0, 3] }), 1, BOB);
      const merged = applyCommit(onBranch, mergeCommit({ 'a.ts': [5, 0], 'b.ts': [0, 3] }), 2, ALICE);

      expect(findNode(merged, 'a.ts')?.size).toBe(15);
      expect(findNode(merged, 'b.ts')?.size).toBe(17);
    });

    it('uses the line count of added files', () => {
      const onBranch = applyCommit(beforeMerge, commit({ 'new.ts': 30 }), 1, BOB);
      const merged = applyCommit(onBranch, mergeCommit({ 'new.ts': 32 }), 2, ALICE);

      expect(findNode(merged, 'new.ts')?.size).toBe(32);
    });

    it('removes the lines of deleted files', () => {
      const merged = applyCommit(beforeMerge, mergeCommit({ 'a.ts': [0, 10] }), 1, ALICE);

      expect(findNode(merged, 'a.ts')?.size).toBe(0);
    });
  });

  describe('coloring', () => {
    it('assigns new files and folders to the contributor and the commit that created them', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/new/b.ts': 20 }), 1, BOB);

      const createdByAlice = { contributor: ALICE, changeIteration: 0 };
      const createdByBob = { contributor: BOB, changeIteration: 1 };
      expect(findNode(first, 'src')).toMatchObject(createdByAlice);
      expect(findNode(first, 'src/a.ts')).toMatchObject(createdByAlice);
      expect(findNode(second, 'src/new')).toMatchObject(createdByBob);
      expect(findNode(second, 'src/new/b.ts')).toMatchObject(createdByBob);
    });

    it('keeps the contributor of files that are not part of the commit', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/b.ts': 20 }), 1, BOB);

      expect(findNode(second, 'src/a.ts')).toMatchObject({ contributor: ALICE, changeIteration: 0 });
    });

    it('assigns a changed file to the last contributor', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/a.ts': [7, 2] }), 1, BOB);

      expect(findNode(second, 'src/a.ts')).toMatchObject({ contributor: BOB, changeIteration: 1 });
    });

    it('keeps the contributor of files that are changed by a merge', () => {
      // A merge lists all changes of its branch again. They were made by the authors of the branch, not by the person merging.
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, mergeCommit({ 'src/a.ts': [7, 2] }), 1, BOB, new Map([['src/a.ts', 15]]));

      expect(findNode(second, 'src/a.ts')).toMatchObject({ size: 15, contributor: ALICE, changeIteration: 0 });
    });

    it('assigns files that are new in a merge to its author', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, mergeCommit({ 'src/b.ts': 20 }), 1, BOB);

      expect(findNode(second, 'src/b.ts')).toMatchObject({ contributor: BOB, changeIteration: 1 });
    });

    it('keeps the contributor of an existing folder when a file in it changes', () => {
      const first = applyCommit({}, commit({ 'src/a.ts': 10 }), 0, ALICE);
      const second = applyCommit(first, commit({ 'src/a.ts': [7, 2] }), 1, BOB);

      expect(findNode(second, 'src')).toMatchObject({ contributor: ALICE, changeIteration: 0 });
    });
  });
});

describe('buildFileTreeHistory', () => {
  const history = buildFileTreeHistory([
    { signature: 'alice', ...commit({ 'a.ts': 10 }) },
    { signature: 'bob', ...commit({ 'b.ts': 20 }) },
    { signature: 'alice', ...commit({ 'a.ts': [7, 2], 'c.ts': 5 }) },
  ]);

  it('returns the complete file tree after each commit', () => {
    expect(history.fileTreeHistory.map(childNames)).toEqual([['a.ts'], ['a.ts', 'b.ts'], ['a.ts', 'b.ts', 'c.ts']]);
    expect(history.fileTreeHistory.map((tree) => findNode(tree, 'a.ts')?.size)).toEqual([10, 10, 15]);
  });

  it('numbers the contributors in the order of their first commit, starting at 1', () => {
    expect([...history.contributors]).toEqual([
      ['alice', 1],
      ['bob', 2],
    ]);
    expect(findNode(history.fileTreeHistory[2], 'b.ts')).toMatchObject({ contributor: 2, changeIteration: 1 });
    expect(findNode(history.fileTreeHistory[2], 'c.ts')).toMatchObject({ contributor: 1, changeIteration: 2 });
  });

  describe('parallel branches', () => {
    // main:   base ------------- merge1 ---- merge2
    // a:        +---- a ---------+             |
    // b:        +---------- b -----------------+
    const base = { sha: 'base', ...commit({ 'a.ts': 10 }, []) };
    const historyOf = (...commits: Parameters<typeof buildFileTreeHistory>[0]) => buildFileTreeHistory([base, ...commits]).fileTreeHistory;
    const sizesOf = (path: string, trees: TreeNode[]) => trees.map((tree) => findNode(tree, path)?.size);

    it('sets the exact size when a conflict is resolved in a merge', () => {
      const trees = historyOf(
        { sha: 'a', ...commit({ 'new.ts': 100 }, ['base']) },
        { sha: 'b', ...commit({ 'new.ts': 50 }, ['base']) },
        { sha: 'merge1', ...commit({ 'new.ts': 100 }, ['base', 'a']) },
        { sha: 'merge2', ...commit({ 'new.ts': [40, 10] }, ['merge1', 'b']) },
      );

      expect(sizesOf('new.ts', trees)).toEqual([undefined, 100, 50, 100, 130]);
    });

    it('sets the exact size of a file that a merge does not list, because it keeps the version of the first parent', () => {
      const trees = historyOf(
        { sha: 'a', ...commit({ 'a.ts': [5, 0] }, ['base']) },
        { sha: 'b', ...commit({ 'a.ts': [7, 0] }, ['base']) },
        { sha: 'merge', ...commit({}, ['a', 'b']) },
      );

      expect(sizesOf('a.ts', trees)).toEqual([10, 15, 22, 15]);
    });

    it('recognizes parallel changes that lead to the same size', () => {
      const trees = historyOf(
        { sha: 'a', ...commit({ 'a.ts': [5, 0] }, ['base']) },
        { sha: 'b', ...commit({ 'a.ts': [5, 0] }, ['base']) },
        { sha: 'merge', ...commit({}, ['a', 'b']) },
      );

      expect(sizesOf('a.ts', trees)).toEqual([10, 15, 20, 15]);
    });

    it('counts the changes of a branch once if there are no parallel changes', () => {
      const trees = historyOf(
        { sha: 'a1', ...commit({ 'a.ts': [5, 0] }, ['base']) },
        { sha: 'a2', ...commit({ 'a.ts': [0, 3] }, ['a1']) },
        { sha: 'merge', ...commit({ 'a.ts': [2, 0] }, ['base', 'a2']) },
        { sha: 'after', ...commit({ 'a.ts': [1, 0] }, ['merge']) },
      );

      expect(sizesOf('a.ts', trees)).toEqual([10, 15, 12, 12, 13]);
    });

    it('does not correct sizes if a part of the history is missing', () => {
      const trees = historyOf(
        { sha: 'a', ...commit({ 'a.ts': [5, 0] }, ['base']) },
        { sha: 'merge', ...commit({ 'a.ts': [5, 0] }, ['not loaded', 'a']) },
        { sha: 'after', ...commit({ 'a.ts': [1, 0] }, ['merge']) },
      );

      expect(sizesOf('a.ts', trees)).toEqual([10, 15, 15, 16]);
    });
  });

  it('returns no trees if there are no commits', () => {
    expect(buildFileTreeHistory([]).fileTreeHistory).toEqual([]);
  });
});
