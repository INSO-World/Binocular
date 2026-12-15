import type {
  DataPluginNarrativeEvent,
  DataPluginNarrativeEventType,
  DataPluginNarrativeSegment,
} from '../../../../../interfaces/dataPluginInterfaces/dataPluginNarratives.ts';
import type { AuthorType } from '../../../../../../types/data/authorType.ts';
import { eventTypeStyles } from './utilities.ts';

/**
 * Which events of the narrative are shown, as chosen in the narrative itself. Within a dimension any value matches,
 * the dimensions must all match. Who caused the events is chosen in Binocular's global author list, see {@link AuthorSelection}.
 */
export interface NarrativeFilter {
  /** event types to show, all of them by default */
  types: DataPluginNarrativeEventType[];
  /** modules whose events are shown, all if empty */
  modules: string[];
}

/**
 * The authors chosen in Binocular's global author list, as ids to match against the actor ids of the events.
 * Developers are identified by their git signature, like in the other visualizations.
 */
export interface AuthorSelection {
  /** git signatures of the chosen developers, matched against VCS events */
  signatures: Set<string>;
  /** ids of the accounts assigned to the chosen developers, matched against ITS and CI events */
  accountIds: Set<string>;
}

export const allEventTypes = Object.keys(eventTypeStyles) as DataPluginNarrativeEventType[];

export const noFilter: NarrativeFilter = { types: allEventTypes, modules: [] };

export interface FilterOption {
  value: string;
  /** number of events in the whole narrative */
  count: number;
}

/**
 * Whether the filter of the narrative hides any event.
 */
export function isFilterActive(filter: NarrativeFilter): boolean {
  return filter.types.length < allEventTypes.length || filter.modules.length > 0;
}

/**
 * Turns Binocular's global author list into the ids to filter the events by.
 * Authors merged into another one carry its selection, so they need no special treatment.
 * Returns `null`, meaning that nothing is filtered, if every author is chosen or the list is not loaded.
 */
export function authorSelectionOf(authors: AuthorType[] | undefined): AuthorSelection | null {
  if (authors === undefined || authors.every((author) => author.selected)) {
    return null;
  }
  const chosen = authors.filter((author) => author.selected);
  return {
    signatures: new Set(chosen.map((author) => author.user.gitSignature)),
    accountIds: new Set(chosen.flatMap((author) => (author.user.account ? [String(author.user.account.id)] : []))),
  };
}

/**
 * Whether an event passes the filter and was caused by one of the chosen authors.
 * Events without modules fail a module filter. While authors are filtered, events whose actor is unknown or not assigned to
 * any chosen author fail, e.g. closed issues or builds triggered by an account that is assigned to nobody.
 */
export function matchesFilter(event: DataPluginNarrativeEvent, filter: NarrativeFilter, authors: AuthorSelection | null = null): boolean {
  return (
    filter.types.includes(event.type) &&
    (filter.modules.length === 0 || event.modules.some((module) => filter.modules.includes(module))) &&
    (authors === null || (event.actorId !== null && (event.source === 'VCS' ? authors.signatures : authors.accountIds).has(event.actorId)))
  );
}

/**
 * Keeps only the events that pass the filter and were caused by the chosen authors, and derives key figures, actors and
 * top module from them again, the same way the backend does. The summary stays the one of the whole segment, as it is
 * written by the backend. Segments are kept even if no event passes, so that the timeline does not change its shape.
 * Without an active filter and author selection the segments are returned as they are.
 */
export function applyFilter(
  segments: DataPluginNarrativeSegment[],
  filter: NarrativeFilter,
  authors: AuthorSelection | null = null,
): DataPluginNarrativeSegment[] {
  if (!isFilterActive(filter) && authors === null) {
    return segments;
  }
  return segments.map((segment) => {
    const events = segment.events.filter((event) => matchesFilter(event, filter, authors));
    const count = (type: DataPluginNarrativeEventType) => events.filter((event) => event.type === type).length;
    return {
      ...segment,
      events,
      actors: mostFrequentFirst(events.flatMap((event) => (event.actor === null ? [] : [event.actor]))),
      // Like the backend, only commits and merges decide the top module
      topModule: mostFrequentFirst(events.filter((event) => event.source === 'VCS').flatMap((event) => event.modules))[0] ?? null,
      commitCount: count('COMMIT'),
      mergeCount: count('MERGE'),
      issuesOpened: count('ISSUE_OPENED'),
      issuesClosed: count('ISSUE_CLOSED'),
      buildsSucceeded: count('BUILD_SUCCEEDED'),
      buildsFailed: count('BUILD_FAILED'),
    };
  });
}

/**
 * All modules touched by an event of the narrative, alphabetically, with their number of events.
 * Selected modules that are no longer part of the narrative are kept with 0 events, so that they can be deselected.
 */
export function moduleOptions(segments: DataPluginNarrativeSegment[], selected: string[]): FilterOption[] {
  return optionsOf(
    segments.flatMap((segment) => segment.events.flatMap((event) => event.modules)),
    selected,
  );
}

function optionsOf(values: string[], selected: string[]): FilterOption[] {
  const counts = countsOf(values);
  selected.forEach((value) => counts.set(value, counts.get(value) ?? 0));
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }));
}

// Most frequent first, alphabetically by code point on a tie, as the backend orders them
function mostFrequentFirst(values: string[]): string[] {
  return [...countsOf(values).entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || (a < b ? -1 : a > b ? 1 : 0))
    .map(([value]) => value);
}

function countsOf(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return counts;
}
