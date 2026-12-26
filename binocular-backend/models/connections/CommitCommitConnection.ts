'use strict';

import Connection from '../Connection.ts';
import Commit, { CommitDataType } from '../models/Commit';

export interface CommitCommitConnectionDataType {
  //position in the list of parents. The changes of a merge commit refer to its first parent (0).
  parentIndex: number;
}

class CommitCommitConnection extends Connection<CommitCommitConnectionDataType, CommitDataType, CommitDataType> {
  constructor() {
    super();
  }

  ensureCollection() {
    return super.ensureCollection(Commit, Commit);
  }
}
export default new CommitCommitConnection();
