import type {
  DataPluginNarrativeEventType,
  DataPluginNarrativeSegment,
} from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';

export interface EventTypeStyle {
  label: string;
  color: string;
}

// One label and color per event type, shared by the bars and the legend of the timeline.
export const eventTypeStyles: Record<DataPluginNarrativeEventType, EventTypeStyle> = {
  COMMIT: { label: 'Commits', color: '#3b82f6' },
  MERGE: { label: 'Merges', color: '#8b5cf6' },
  ISSUE_OPENED: { label: 'Issues opened', color: '#f59e0b' },
  ISSUE_CLOSED: { label: 'Issues closed', color: '#14b8a6' },
  BUILD_SUCCEEDED: { label: 'Builds succeeded', color: '#22c55e' },
  BUILD_FAILED: { label: 'Builds failed', color: '#ef4444' },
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

/**
 * Human-readable period of a segment, e.g. `June 2024` for a month or `3 Jun – 9 Jun 2024` for a week.
 * Segments are in UTC and their end is exclusive, so a week ends on the Sunday before `end`.
 */
export function formatSegmentPeriod(segment: DataPluginNarrativeSegment): string {
  const start = new Date(segment.start);
  if (segment.granularity === 'MONTH') {
    return start.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  const lastDay = new Date(new Date(segment.end).getTime() - 1);
  const startText = start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const lastDayText = lastDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${startText} – ${lastDayText}`;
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
