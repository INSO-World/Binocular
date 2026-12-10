import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeEventType,
  DataPluginNarrativeSegment,
} from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export interface EventTypeStyle {
  /** name of several events of the type, used for key figures */
  label: string;
  /** name of a single event of the type */
  singular: string;
  color: string;
}

// One name and color per event type, shared by the bars, the legend and the segment details.
export const eventTypeStyles: Record<DataPluginNarrativeEventType, EventTypeStyle> = {
  COMMIT: { label: 'Commits', singular: 'Commit', color: '#3b82f6' },
  MERGE: { label: 'Merges', singular: 'Merge', color: '#8b5cf6' },
  ISSUE_OPENED: { label: 'Issues opened', singular: 'Issue opened', color: '#f59e0b' },
  ISSUE_CLOSED: { label: 'Issues closed', singular: 'Issue closed', color: '#14b8a6' },
  BUILD_SUCCEEDED: { label: 'Builds succeeded', singular: 'Build succeeded', color: '#22c55e' },
  BUILD_FAILED: { label: 'Builds failed', singular: 'Build failed', color: '#ef4444' },
};

export interface SegmentActivity extends EventTypeStyle {
  type: DataPluginNarrativeEventType;
  count: number;
}

/**
 * Key figures of a segment in a fixed order, one entry per event type.
 */
export function activityOf(segment: DataPluginNarrativeSegment): SegmentActivity[] {
  const counts: Record<DataPluginNarrativeEventType, number> = {
    COMMIT: segment.commitCount,
    MERGE: segment.mergeCount,
    ISSUE_OPENED: segment.issuesOpened,
    ISSUE_CLOSED: segment.issuesClosed,
    BUILD_SUCCEEDED: segment.buildsSucceeded,
    BUILD_FAILED: segment.buildsFailed,
  };
  return (Object.keys(eventTypeStyles) as DataPluginNarrativeEventType[]).map((type) => ({
    type,
    ...eventTypeStyles[type],
    count: counts[type],
  }));
}

/**
 * Highest key figure over all segments, so that the bars of all segments share one scale.
 * Returns 0 if no segment has an event.
 */
export function maxActivity(segments: DataPluginNarrativeSegment[]): number {
  return Math.max(0, ...segments.flatMap((segment) => activityOf(segment).map((activity) => activity.count)));
}

// Month names written out instead of taken from toLocaleString, whose short names differ between ICU versions (`Sep`, `Sept`)
const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const dayAndShortMonth = (date: Date) => `${date.getUTCDate()} ${monthNames[date.getUTCMonth()].substring(0, 3)}`;

/**
 * Human-readable period of a segment, e.g. `June 2024` for a month or `3 Jun – 9 Jun 2024` for a week.
 * Segments are in UTC and their end is exclusive, so a week ends on the Sunday before `end`.
 */
export function formatSegmentPeriod(segment: DataPluginNarrativeSegment): string {
  const start = new Date(segment.start);
  if (segment.granularity === 'MONTH') {
    return `${monthNames[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
  }
  const lastDay = new Date(new Date(segment.end).getTime() - 1);
  return `${dayAndShortMonth(start)} – ${dayAndShortMonth(lastDay)} ${lastDay.getUTCFullYear()}`;
}

/**
 * The most active actors of a segment, followed by how many more there are, e.g. `Alice, Bob, Carol +2`.
 * Returns null if nobody caused an event.
 */
export function formatActors(actors: string[], shown = 3): string | null {
  if (actors.length === 0) {
    return null;
  }
  const hidden = actors.length - shown;
  return actors.slice(0, shown).join(', ') + (hidden > 0 ? ` +${hidden}` : '');
}

/**
 * Date and time of an event in UTC, e.g. `5 Jun 2024, 08:00`.
 */
export function formatEventTime(timestamp: string): string {
  const date = new Date(timestamp);
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${dayAndShortMonth(date)} ${date.getUTCFullYear()}, ${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())}`;
}

/**
 * Short reference of a commit, issue or build from its key, e.g. `a1b2c3d` for `VCS:a1b2c3d4e5…`,
 * `#12` for `ITS:12` and `#7` for `CI:7`. Unknown keys are returned unchanged.
 */
export function formatEntityRef(entityKey: string): string {
  const [source, ref] = splitEntityKey(entityKey);
  switch (source) {
    case 'VCS':
      return ref.substring(0, 7);
    case 'ITS':
    case 'CI':
      return `#${ref}`;
    default:
      return entityKey;
  }
}

/**
 * Human-readable name of a commit, issue or build from its key, e.g. `Commit a1b2c3d`, `Issue #12` or `Build #7`.
 * Unknown keys are returned unchanged.
 */
export function formatEntityKey(entityKey: string): string {
  const kinds: Record<string, string> = { VCS: 'Commit', ITS: 'Issue', CI: 'Build' };
  const kind = kinds[splitEntityKey(entityKey)[0]];
  return kind ? `${kind} ${formatEntityRef(entityKey)}` : entityKey;
}

function splitEntityKey(entityKey: string): [string, string] {
  const separator = entityKey.indexOf(':');
  return [entityKey.substring(0, separator), entityKey.substring(separator + 1)];
}

/**
 * Whether an event is about the given commit, issue or build.
 */
export function isAbout(event: DataPluginNarrativeEvent, entityKey: string | null): boolean {
  return entityKey !== null && event.entityKey === entityKey;
}

/**
 * Start of the segment that tells about the given commit, issue or build, so that a related entity can be drilled into.
 * The preferred segment wins if it has an event of the entity, otherwise the earliest such segment.
 * Returns null if the entity is not part of the narrative, e.g. because it lies outside the selected period.
 */
export function findSegmentOf(segments: DataPluginNarrativeSegment[], entityKey: string, preferredStart: string | null): string | null {
  const candidates = segments.filter((segment) => segment.events.some((event) => isAbout(event, entityKey)));
  const preferred = candidates.find((segment) => segment.start === preferredStart);
  return (preferred ?? candidates[0])?.start ?? null;
}
