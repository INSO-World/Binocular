export function applyCommit(fileTree, commit, commitIndex, contributor) {
  fileTree = structuredClone(fileTree);
  for (const file of commit.files.data) {
    const path = file.file.path.split('/');
    modifyFile(fileTree, path, file, commitIndex, contributor);
  }
  return fileTree;
}

function modifyFile(fileTree, path, file, commitIndex, contributor, prevPath = '', parentPaths = []) {
  if (path.length === 0) {
    fileTree.size = file.lineCount;
  } else {
    const fullPath = !prevPath ? path[0] : prevPath + '/' + path[0];
    if (!fileTree.children) {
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
    modifyFile(currentNode, path.slice(1), file, commitIndex, contributor, fullPath, [fullPath, ...parentPaths]);
  }
}
