/**
 * Data contract of the software history narrative: the VCS, ITS and CI events of a period,
 * correlated and cut into consecutive segments.
 */
export interface DataPluginNarratives {
  /**
   * @param from start of the period (inclusive), any string `new Date()` understands
   * @param to end of the period (inclusive)
   * @param granularity time unit the narrative is cut into
   * @returns the segments in chronological order, including empty ones between the first and the last event
   */
  getAll: (from: string, to: string, granularity: DataPluginNarrativeGranularity) => Promise<DataPluginNarrativeSegment[]>;
}

/** Time unit of a segment. Weeks start on Monday. */
export type DataPluginNarrativeGranularity = 'MONTH' | 'WEEK';

/** Where an event comes from: version control, issue tracking or continuous integration. */
export type DataPluginNarrativeSource = 'VCS' | 'ITS' | 'CI';

export type DataPluginNarrativeEventType = 'COMMIT' | 'MERGE' | 'ISSUE_OPENED' | 'ISSUE_CLOSED' | 'BUILD_SUCCEEDED' | 'BUILD_FAILED';

/** One period of a narrative with its events, key figures and textual summary. */
export interface DataPluginNarrativeSegment {
  granularity: DataPluginNarrativeGranularity;
  /** start of the period (inclusive), ISO-8601 in UTC */
  start: string;
  /** end of the period (exclusive), ISO-8601 in UTC */
  end: string;
  /** template-based micro-summary of the events */
  summary: string;
  /** module touched by most commits and merges, null if none touched a file */
  topModule: string | null;
  /** everyone who caused an event in the period, most active first */
  actors: string[];
  commitCount: number;
  mergeCount: number;
  issuesOpened: number;
  issuesClosed: number;
  buildsSucceeded: number;
  buildsFailed: number;
  /** the events of the period in chronological order */
  events: DataPluginNarrativeEvent[];
}

/**
 * A single thing that happened to a commit, issue or build.
 * Entities are identified by a key of the form `SOURCE:ref`, e.g. `VCS:<sha>`, `ITS:<issue number>`, `CI:<build id>`.
 */
export interface DataPluginNarrativeEvent {
  /** unique within a narrative, of the form `TYPE:ref` */
  id: string;
  type: DataPluginNarrativeEventType;
  source: DataPluginNarrativeSource;
  /** key of the commit, issue or build the event is about */
  entityKey: string;
  /** ISO-8601 in UTC */
  timestamp: string;
  title: string;
  /** name of who caused the event, null if unknown */
  actor: string | null;
  /**
   * id of who caused the event, null if unknown: the git signature of the developer for VCS events, the id of the account for ITS
   * and CI events. Matches `user.gitSignature` and `user.account.id` of Binocular's author list.
   */
  actorId: string | null;
  /** top-level directories the event touched, `(root)` for files in the repository root */
  modules: string[];
  /** keys of the entities this event is correlated with */
  relatedEntityKeys: string[];
  webUrl: string | null;
}
