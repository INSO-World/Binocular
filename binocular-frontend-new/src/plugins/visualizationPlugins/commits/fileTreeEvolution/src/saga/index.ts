'use strict';

import { createAction } from 'redux-actions';

import { fetchFactory, timestampedActionFactory } from '../../../sagas/utils.js';
import { graphQl } from '../../../utils';
import { buildFileTreeHistory } from '../utilities/fileTree';

export const requestFileTreeEvolutionData = createAction('REQUEST_FILE_TREE_EVOLUTION_DATA');
export const receiveFileTreeEvolutionData = timestampedActionFactory('RECEIVE_FILE_TREE_EVOLUTION_DATA');
export const receiveFileTreeEvolutionDataError = createAction('RECEIVE_FILE_TREE_EVOLUTION_DATA_ERROR');

export default function* () {
  // fetch data once on entry
  yield* fetchFileTreeEvolutionData();
}

export const fetchFileTreeEvolutionData = fetchFactory(
  function* () {
    return yield graphQl
      .query(
        `{  
        commits(sort: "ASC") {
          data {
            date
            message
            signature
            files {
              data {
                stats {
                  additions
                  deletions
                }
                file {
                  path,
                }
                lineCount
              }
            }
          }
        }
      }`,
      )
      .then((resp) => {
        const { fileTreeHistory, contributors } = buildFileTreeHistory(resp.commits.data);
        return {
          fileTreeHistory,
          commits: resp.commits.data,
          contributors: contributors,
        };
      });
  },
  requestFileTreeEvolutionData,
  receiveFileTreeEvolutionData,
  receiveFileTreeEvolutionDataError,
);
